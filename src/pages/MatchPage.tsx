import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ECONOMY_CONFIG } from '../config/economy';
import { PENS, type PenId } from '../config/pens';
import { chooseBotIntent } from '../engine/bot';
import { edgeDistanceFromCell, edgesShareVertex } from '../engine/pathfinding';
import {
  createGame,
  forfeitPlayer,
  matchHasBots,
  resolveTurn,
  resolveTugOfWar,
} from '../engine/resolver';
import type {
  Coord,
  Direction,
  EdgeCoord,
  GameState,
  PlayerId,
  PlayerIntent,
  TugOfWarChoice,
  TurnEvent,
} from '../engine/types';
import { soundEngine } from '../audio/soundEngine';
import { musicEngine } from '../audio/musicEngine';
import { isFirebaseConfigured, sha256Hex } from '../services/firebase';
import { profileService, type MatchRewardResult } from '../services/profileService';
import {
  DISCONNECT_FORFEIT_MS,
  DISCONNECT_WARNING_MS,
  HEARTBEAT_INTERVAL_MS,
  roomService,
  serializeIntentPayload,
  type ChatMessage,
  type RoomData,
  type RoomSeat,
  type RoomTurnIntent,
} from '../services/roomService';
import { telemetryService } from '../services/telemetryService';
import { useTheme } from '../components/layout/ThemeContext';
import {
  formatChessCoord,
  formatChessEdge,
  GameBoard,
  PlayerShapeBadge,
} from '../components/board/GameBoard';
import {
  MatchHud,
  type ChatMessageItem,
  type MatchLogEntry,
} from '../components/hud/MatchHud';
import { ViTraceMascot } from '../components/common/PenVisuals';
import {
  MatchVfxOverlay,
  type LegendaryDrawAlertItem,
  type PenCastCalloutItem,
} from '../components/match/MatchVfxOverlay';
import { TugOfWarModal } from '../components/modals/TugOfWarModal';
import { MatchResultModal } from '../components/modals/MatchResultModal';

export interface MatchPageProps {
  roomCode: string;
  onExitMatch: (returnTo?: 'home' | 'lobby') => void;
  onGoToRoll?: () => void;
}

function toPlayerIntent(
  roomIntent: (RoomTurnIntent & { secondaryMove?: Direction }) | undefined
): PlayerIntent {
  if (!roomIntent) return { type: 'auto' };
  if (roomIntent.type === 'move') {
    return { type: 'move', direction: roomIntent.direction ?? 'right' };
  }
  return {
    type: 'draw',
    targetCell: roomIntent.target,
    secondaryCell: roomIntent.secondaryCell,
    targetEdge: roomIntent.targetEdge,
    customEdges: roomIntent.customEdges,
    direction: roomIntent.direction,
    dashSteps: roomIntent.dashSteps,
    predictedAction: roomIntent.predictedAction,
    targetPlayerId: roomIntent.targetPlayerId,
    secondaryMove: roomIntent.secondaryMove,
  };
}

function playEventSound(ev: TurnEvent): void {
  switch (ev.type) {
    case 'edge_created':
      soundEngine.play('wall');
      break;
    case 'mark_created':
      if (ev.mark.type === 'glue') soundEngine.play('glue');
      else if (ev.mark.type === 'ice') soundEngine.play('ice');
      else if (ev.mark.type === 'wax' || ev.mark.type === 'arrow') soundEngine.play('wax');
      else if (ev.mark.type === 'portal') soundEngine.play('portal');
      else if (ev.mark.type === 'trap' || ev.mark.type === 'sinkhole') soundEngine.play('trap');
      else soundEngine.play('draw');
      break;
    case 'mark_erased':
    case 'mark_pushed':
    case 'edge_erased':
    case 'edge_pushed':
    case 'pen_drawn':
    case 'marks_revealed':
    case 'pen_copied':
      soundEngine.play('draw');
      break;
    case 'status_applied':
    case 'mirror_reflected':
      soundEngine.play('status');
      break;
    case 'draw_blocked_exit_law':
    case 'move_bounced':
      soundEngine.play('error');
      break;
    case 'teleport':
      soundEngine.play('teleport');
      break;
    case 'player_moved':
      if (ev.reason === 'ice') soundEngine.play('ice');
      else if (ev.reason === 'wax' || ev.reason === 'arrow') soundEngine.play('wax');
      else if (ev.reason === 'portal') soundEngine.play('portal');
      else if (ev.reason === 'trap' || ev.reason === 'sinkhole') soundEngine.play('trap');
      else soundEngine.play('click');
      break;
    case 'trap_triggered':
    case 'sinkhole_triggered':
      soundEngine.play('trap');
      break;
    case 'glue_triggered':
      soundEngine.play('glue');
      break;
    case 'match_finished':
      soundEngine.play('win');
      break;
  }
}

export const MatchPage: React.FC<MatchPageProps> = ({ roomCode, onExitMatch, onGoToRoll }) => {
  const { dict, language, profile } = useTheme();

  const [room, setRoom] = useState<RoomData | null>(null);
  const [authUid, setAuthUid] = useState<string | null>(null);

  useEffect(() => {
    return roomService.subscribeAuthUid(setAuthUid);
  }, []);

  const isOnlineRoom = Boolean(room && room.mode === 'online' && !room.isOfflineFallback);
  const localPlayerId = useMemo(() => {
    const useOnline = room ? isOnlineRoom : isFirebaseConfigured;
    if (!useOnline) return profile.deviceId;
    return authUid ?? roomService.getActivePlayerId(profile.deviceId, true);
  }, [authUid, profile.deviceId, room, isOnlineRoom]);
  const turnDurationSeconds = ECONOMY_CONFIG.match.turnDurationSeconds;

  const [timer, setTimer] = useState<{ turn: number; secondsLeft: number }>({
    turn: 0,
    secondsLeft: turnDurationSeconds,
  });
  const [isAnimating, setIsAnimating] = useState(false);
  const [desyncWarning, setDesyncWarning] = useState(false);

  const [actionMode, setActionMode] = useState<'move' | 'draw' | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedMoveDirection, setSelectedMoveDirection] = useState<Direction | null>(null);
  const [selectedCell, setSelectedCell] = useState<Coord | null>(null);
  const [selectedSecondaryCell, setSelectedSecondaryCell] = useState<Coord | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<EdgeCoord | null>(null);
  const [selectedCustomEdges, setSelectedCustomEdges] = useState<EdgeCoord[]>([]);
  const [selectedDirection, setSelectedDirection] = useState<Direction | null>(null);
  const [selectedPredictedAction, setSelectedPredictedAction] = useState<'move' | 'draw'>('move');
  const [selectedTargetPlayerId, setSelectedTargetPlayerId] = useState<PlayerId | null>(null);
  const [rewardResult, setRewardResult] = useState<MatchRewardResult | null>(null);
  const [localForfeited, setLocalForfeited] = useState(false);
  const [forfeitedState, setForfeitedState] = useState<GameState | null>(null);
  const [showSlowLoadingExit, setShowSlowLoadingExit] = useState(false);
  const [handoverAcceptedKey, setHandoverAcceptedKey] = useState<string>('');
  const [pingTarget, setPingTarget] = useState<{ coord?: Coord; edge?: EdgeCoord } | null>(null);
  const [revealGraceTurn, setRevealGraceTurn] = useState<number>(-1);
  const [tugRevealGraceKey, setTugRevealGraceKey] = useState<string | null>(null);
  const [tugTimedOutKey, setTugTimedOutKey] = useState<string | null>(null);
  const [staleOpponents, setStaleOpponents] = useState<
    Array<{ name: string; secondsRemaining: number }>
  >([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [logEntries, setLogEntries] = useState<MatchLogEntry[]>([]);
  const [hoverOverlay, setHoverOverlay] = useState<{
    cells?: Coord[];
    edges?: EdgeCoord[];
    color?: string;
  } | null>(null);
  const [revealedPensByPlayer, setRevealedPensByPlayer] = useState<Record<string, PenId[]>>({});
  const [legendaryAlerts, setLegendaryAlerts] = useState<LegendaryDrawAlertItem[]>([]);
  const [castCallouts, setCastCallouts] = useState<PenCastCalloutItem[]>([]);
  const [highlightedLegendaryPlayerIds, setHighlightedLegendaryPlayerIds] = useState<Set<PlayerId>>(
    () => new Set()
  );

  const rngRef = useRef<number>(123456);
  const initializedMatchRef = useRef<string | null>(null);
  const botSubmittedTurnRef = useRef<number>(-1);
  const botTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const resolvingTurnRef = useRef<number>(-1);
  const resolvingTugKeyRef = useRef<string | null>(null);
  const localCommittedTugRef = useRef<{ key: string; choice: TugOfWarChoice } | null>(null);
  const revealedTugKeysRef = useRef<Set<string>>(new Set());
  const animatedTurnKeyRef = useRef<string>('');
  const rewardRecordedRef = useRef<boolean>(false);
  const turnStartRef = useRef<number>(Date.now());
  const rechooseCountRef = useRef<number>(0);
  const pendingTurnActionRef = useRef<{
    turn: number;
    actionType: 'move' | 'draw';
    penId?: PenId;
    selectionTimeMs: number;
    rechooseCount: number;
  } | null>(null);
  const telemetryTurnRef = useRef<number>(0);
  const tugTelemetryLoggedRef = useRef<boolean>(false);
  const staleForfeitedKeyRef = useRef<string>('');
  const roomRef = useRef<RoomData | null>(null);
  const pendingRevealRef = useRef<RoomTurnIntent | null>(null);
  const revealedKeysRef = useRef<Set<string>>(new Set());
  const forfeitedMissingRef = useRef<string>('');
  const prevGameStateRef = useRef<GameState | null>(null);
  const penUsageCountsRef = useRef<Partial<Record<PenId, number>>>({});
  const penCountedTurnRef = useRef<number>(0);
  const loggedTurnRef = useRef<number>(0);
  const lastTurnIntentsRef = useRef<{ turn: number; intents: Record<PlayerId, RoomTurnIntent> }>({
    turn: 0,
    intents: {},
  });

  // Dev-only QA scenario injector (strictly stripped in production builds)
  useEffect(() => {
    if (!import.meta.env.DEV || typeof window === 'undefined') return;
    const scenario = new URLSearchParams(window.location.search).get('devScenario');
    if (!scenario) return;

    const basePlayers = [
      { id: profile.deviceId, name: profile.displayName, isBot: false, deck: profile.deck },
      { id: 'bot-qa-1', name: 'Bot Mèo', isBot: true, deck: profile.deck },
      ...(scenario.includes('4p') || scenario === 'draw_20' || scenario === 'pen_hoan_vi' || scenario === 'pen_phong_an'
        ? [
            { id: 'bot-qa-2', name: 'Bot Gấu', isBot: true, deck: profile.deck },
            { id: 'bot-qa-3', name: 'Bot Thỏ', isBot: true, deck: profile.deck },
          ]
        : []),
    ];
    const sim = createGame(basePlayers, 42);
    if (scenario === 'tug_2p' || scenario === 'tug_4p') {
      sim.status = 'tug_of_war';
      sim.turn = scenario === 'tug_4p' ? 20 : 11;
      sim.players.forEach((p) => {
        if (scenario === 'tug_2p') p.pos = { x: 4, y: 4 };
      });
      sim.tugOfWar = {
        contenders: sim.players.map((p) => p.id),
        round: 1,
        maxRounds: 3,
        reason: scenario === 'tug_4p' ? 'turn_limit_tie' : 'center_tie',
        history: [],
      };
    } else if (scenario === 'draw_20') {
      sim.status = 'finished';
      sim.turn = 20;
      sim.winnerId = null;
      sim.winReason = 'turn_limit';
    } else if (scenario === 'win_4p') {
      sim.status = 'finished';
      sim.turn = 9;
      sim.winnerId = profile.deviceId;
      sim.winReason = 'center';
      sim.players[0].pos = { x: 4, y: 4 };
    } else if (scenario === 'defeat_2p') {
      sim.status = 'finished';
      sim.turn = 8;
      sim.winnerId = 'bot-qa-1';
      sim.winReason = 'center';
      sim.players[1].pos = { x: 4, y: 4 };
    } else if (scenario === 'pens_all' || scenario.startsWith('pen_')) {
      sim.turn = 5;
      sim.players[0].pos = { x: 3, y: 4 };
      const rawPen = scenario === 'pens_all' ? 'cong' : scenario.slice(4);
      if (rawPen === 'exit_law') {
        sim.players[0].currentPen = 'chi';
        sim.players[1].pos = { x: 8, y: 7 };
        sim.edges = [
          { id: 'ex1', x: 7, y: 8, orientation: 'v', ownerId: 'bot-qa-1', ownerSeat: 1, remainingTurns: 2, maxTurns: 2 },
          { id: 'ex2', x: 7, y: 7, orientation: 'v', ownerId: 'bot-qa-1', ownerSeat: 1, remainingTurns: 2, maxTurns: 2 },
        ];
      } else if (rawPen in PENS) {
        sim.players[0].currentPen = rawPen as PenId;
        sim.edges = [
          { id: 'e1', x: 3, y: 4, orientation: 'v', ownerId: 'bot-qa-1', ownerSeat: 1, remainingTurns: 2, maxTurns: 2 },
        ];
        sim.marks = [
          { id: 'm1', type: 'ice', ownerId: 'bot-qa-1', pos: { x: 4, y: 3 }, remainingTurns: 2, maxTurns: 3, hidden: false },
        ];
      }
    }

    setRoom({
      code: roomCode || 'DEVQA',
      mode: 'bot',
      status: sim.status === 'finished' ? 'finished' : 'playing',
      maxPlayers: (sim.players.length as 2 | 3 | 4),
      hostId: profile.deviceId,
      seed: 42,
      countdownEndsAt: null,
      seats: sim.players.map((p) => ({
        seatIndex: p.seatIndex,
        playerId: p.id,
        displayName: p.name,
        isBot: p.isBot,
        isHost: p.id === profile.deviceId,
        ready: true,
        deck: p.deck,
        connected: true,
      })),
      currentTurn: sim.turn,
      intents: {},
      tugChoices: {},
      matchStateJson: JSON.stringify(sim),
      isOfflineFallback: true,
      expiresAt: Date.now() + 86_400_000,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  }, [roomCode, profile.deviceId, profile.displayName, profile.deck]);

  // Subscribe to room updates
  useEffect(() => {
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      if (new URLSearchParams(window.location.search).get('devScenario')) return;
    }
    const unsub = roomService.subscribeRoom(roomCode, (nextRoom) => {
      setRoom(nextRoom);
    });
    return unsub;
  }, [roomCode]);

  // Subscribe to in-match chat messages
  useEffect(() => {
    setChatMessages([]);
    setLogEntries([]);
    loggedTurnRef.current = 0;
    setHoverOverlay(null);
    setRevealedPensByPlayer({});
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      if (new URLSearchParams(window.location.search).get('devScenario')) return;
    }
    return roomService.subscribeChatMessages(roomCode, setChatMessages);
  }, [roomCode]);

  // Keep roomRef synced for cached host migration checks
  roomRef.current = room;

  // Heartbeat (20s), visibilitychange/focus immediate heartbeat, & cached stale-host migration
  useEffect(() => {
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      if (new URLSearchParams(window.location.search).get('devScenario')) return;
    }
    void roomService.heartbeat(roomCode, localPlayerId);
    let lastFocusHeartbeat = 0;

    const triggerImmediateHeartbeat = () => {
      const now = Date.now();
      if (now - lastFocusHeartbeat < 3000) return;
      lastFocusHeartbeat = now;
      void roomService.heartbeat(roomCode, localPlayerId);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerImmediateHeartbeat();
      }
    };

    const handleFocus = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        triggerImmediateHeartbeat();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleFocus);
    }

    const interval = setInterval(() => {
      void roomService.heartbeat(roomCode, localPlayerId);
      void roomService.migrateHostIfStale(roomCode, localPlayerId, roomRef.current);
    }, HEARTBEAT_INTERVAL_MS);

    return () => {
      clearInterval(interval);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleFocus);
      }
    };
  }, [roomCode, localPlayerId]);

  const gameState: GameState | null = useMemo(() => {
    if (!room?.matchStateJson) return null;
    try {
      return JSON.parse(room.matchStateJson) as GameState;
    } catch {
      return null;
    }
  }, [room?.matchStateJson]);

  const isHost = Boolean(room && room.hostId === localPlayerId);

  // Show Back to Home button on Loading screen only after 2 seconds
  useEffect(() => {
    if (room && gameState) {
      setShowSlowLoadingExit(false);
      return;
    }
    const t = setTimeout(() => setShowSlowLoadingExit(true), 2000);
    return () => clearTimeout(t);
  }, [room, gameState]);

  // Host initializes GameState when match begins
  useEffect(() => {
    if (!room || !isHost) return;
    if (room.status !== 'playing' || room.matchStateJson) return;
    if (initializedMatchRef.current === room.code) return;

    const activeSeats = room.seats.filter((s): s is RoomSeat => s !== null);
    if (activeSeats.length < 2) return;

    initializedMatchRef.current = room.code;
    rngRef.current = room.seed;

    const initial = createGame(
      activeSeats.map((s) => ({
        id: s.playerId,
        name: s.displayName,
        isBot: s.isBot,
        deck: s.deck,
      })),
      room.seed
    );

    void roomService.commitHostResolution(room.code, {
      nextTurn: initial.turn,
      matchStateJson: JSON.stringify(initial),
      finished: false,
      expectedTurn: 1,
    });
  }, [room, isHost]);

  // Determine active local viewer (supports pass-and-play)
  const viewerId: PlayerId = useMemo(() => {
    if (!gameState || !room) return localPlayerId;
    if (room.mode === 'pass_and_play') {
      const nextHuman = gameState.players.find(
        (p) => !p.isBot && !p.eliminated && room.intents[p.id]?.turn !== gameState.turn
      );
      if (nextHuman) return nextHuman.id;
      return gameState.players.find((p) => !p.isBot && !p.eliminated)?.id ?? localPlayerId;
    }
    return localPlayerId;
  }, [gameState, room, localPlayerId]);

  const viewerPlayer = useMemo(
    () => gameState?.players.find((p) => p.id === viewerId) ?? null,
    [gameState, viewerId]
  );

  const canMove = Boolean(
    viewerPlayer &&
      !viewerPlayer.eliminated &&
      !(viewerPlayer.gluedTurns > 0 && !viewerPlayer.gluedJustApplied) &&
      !(viewerPlayer.sealedTurns > 0 && !viewerPlayer.sealedJustApplied)
  );

  // Reset local selection when turn or viewer changes
  useEffect(() => {
    setActionMode(null);
    setSelectedMoveDirection(null);
    setSelectedCell(null);
    setSelectedEdge(null);
    setSelectedDirection(null);
    setSelectedTargetPlayerId(null);
    rechooseCountRef.current = 0;
  }, [gameState?.turn, viewerId]);

  // Turn Resolution Animation (2.1s across 3 phases: Draw -> Pen -> Move, or instant if skipAnimations)
  useEffect(() => {
    if (!gameState) return;
    const animKey = `${gameState.turn}-${gameState.status}-${gameState.lastTurnEvents.length}`;
    if (gameState.lastTurnEvents.length === 0 || animatedTurnKeyRef.current === animKey) {
      return;
    }
    animatedTurnKeyRef.current = animKey;

    const events = gameState.lastTurnEvents;

    // Collect pen cast callouts (Rare / Epic / Legendary) and Legendary draw alerts
    const nextCasts: PenCastCalloutItem[] = [];
    for (const act of Object.values(gameState.lastTurnActions ?? {})) {
      if (act.type === 'draw' && act.penId) {
        const rarity = PENS[act.penId]?.rarity ?? 'common';
        if (rarity !== 'common') {
          const pl = gameState.players.find((p) => p.id === act.playerId);
          nextCasts.push({
            id: `cast-${gameState.turn}-${act.playerId}-${act.penId}`,
            playerName: pl?.name ?? act.playerId,
            seatIndex: pl?.seatIndex ?? 0,
            penId: act.penId,
            rarity,
          });
        }
      }
    }
    const rarityPriority = { legendary: 3, epic: 2, rare: 1, common: 0 } as const;
    nextCasts.sort((a, b) => rarityPriority[b.rarity] - rarityPriority[a.rarity]);

    const nextLegendaryDraws: LegendaryDrawAlertItem[] = [];
    const nextLegendaryPlayerIds = new Set<PlayerId>();
    for (const ev of events) {
      if (ev.type === 'pen_drawn') {
        const r = PENS[ev.nextPen]?.rarity;
        if (r === 'legendary' || r === 'epic') {
          const pl = gameState.players.find((p) => p.id === ev.by);
          nextLegendaryDraws.push({
            id: `leg-${gameState.turn}-${ev.by}-${ev.nextPen}`,
            playerName: pl?.name ?? ev.by,
            seatIndex: pl?.seatIndex ?? 0,
            penId: ev.nextPen,
            rarity: r,
          });
          nextLegendaryPlayerIds.add(ev.by);
        }
      } else if (ev.type === 'pen_copied') {
        const r = PENS[ev.copiedPen]?.rarity;
        if (r === 'legendary' || r === 'epic') {
          const pl = gameState.players.find((p) => p.id === ev.by);
          nextLegendaryDraws.push({
            id: `legcp-${gameState.turn}-${ev.by}-${ev.copiedPen}`,
            playerName: pl?.name ?? ev.by,
            seatIndex: pl?.seatIndex ?? 0,
            penId: ev.copiedPen,
            rarity: r,
          });
          nextLegendaryPlayerIds.add(ev.by);
        }
      }
    }
    nextLegendaryDraws.sort((a, b) => (a.rarity === 'legendary' ? 0 : 1) - (b.rarity === 'legendary' ? 0 : 1));
    const hasLegDraw = nextLegendaryDraws.some((d) => d.rarity !== 'epic');

    if (nextCasts.length > 0 && !profile.skipAnimations) {
      setCastCallouts(nextCasts);
      soundEngine.playPenCast(nextCasts[0].rarity);
    }

    if (profile.skipAnimations) {
      events.forEach(playEventSound);
      if (nextLegendaryDraws.length > 0) {
        setLegendaryAlerts(nextLegendaryDraws);
        setHighlightedLegendaryPlayerIds(nextLegendaryPlayerIds);
        if (hasLegDraw) {
          soundEngine.playLegendaryAlert();
        } else {
          soundEngine.playPenCast('epic');
        }
      }
      setIsAnimating(false);
      const tSkip = setTimeout(() => {
        setLegendaryAlerts([]);
        setHighlightedLegendaryPlayerIds(new Set());
      }, 2600);
      return () => clearTimeout(tSkip);
    }
    const drawEvents = events.filter(
      (e) =>
        e.type === 'mark_created' ||
        e.type === 'mark_erased' ||
        e.type === 'mark_pushed' ||
        e.type === 'edge_created' ||
        e.type === 'edge_erased' ||
        e.type === 'edge_pushed' ||
        e.type === 'draw_blocked_exit_law'
    );
    const penEvents = events.filter(
      (e) =>
        e.type === 'pen_drawn' ||
        e.type === 'status_applied' ||
        e.type === 'teleport' ||
        e.type === 'marks_revealed' ||
        e.type === 'mirror_reflected' ||
        e.type === 'pen_copied'
    );
    const moveEvents = events.filter(
      (e) =>
        e.type === 'player_moved' ||
        e.type === 'move_bounced' ||
        e.type === 'trap_triggered' ||
        e.type === 'sinkhole_triggered' ||
        e.type === 'glue_triggered' ||
        e.type === 'match_finished'
    );

    setIsAnimating(true);
    drawEvents.forEach(playEventSound);

    const t1 = setTimeout(() => {
      penEvents.forEach(playEventSound);
      setCastCallouts([]);
      if (nextLegendaryDraws.length > 0) {
        setLegendaryAlerts(nextLegendaryDraws);
        setHighlightedLegendaryPlayerIds(nextLegendaryPlayerIds);
        if (hasLegDraw) {
          soundEngine.playLegendaryAlert();
        } else {
          soundEngine.playPenCast('epic');
        }
      }
    }, 700);

    const t2 = setTimeout(() => {
      moveEvents.forEach(playEventSound);
    }, 1400);

    const t3 = setTimeout(() => {
      setIsAnimating(false);
    }, 2100);

    const t4 = setTimeout(() => {
      setLegendaryAlerts([]);
      setHighlightedLegendaryPlayerIds(new Set());
    }, 3300);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [gameState, dict, profile.skipAnimations]);

  // Track revealed intents & verify deterministic resolution across clients
  useEffect(() => {
    if (!room || !gameState) return;
    if (Object.keys(room.intents).length > 0) {
      lastTurnIntentsRef.current = {
        turn: gameState.turn,
        intents: { ...room.intents },
      };
    }

    const prev = prevGameStateRef.current;
    if (
      prev &&
      prev.status === 'playing' &&
      (gameState.turn > prev.turn || gameState.status !== prev.status)
    ) {
      let intentsMap: Record<PlayerId, PlayerIntent> | null = null;
      if (room.lastTurnIntentsJson) {
        try {
          intentsMap = JSON.parse(room.lastTurnIntentsJson) as Record<PlayerId, PlayerIntent>;
        } catch {
          intentsMap = null;
        }
      }
      if (!intentsMap && lastTurnIntentsRef.current.turn === prev.turn) {
        intentsMap = {};
        for (const p of prev.players) {
          if (p.eliminated) continue;
          const ri = lastTurnIntentsRef.current.intents[p.id];
          intentsMap[p.id] =
            ri && ri.turn === prev.turn && ri.revealed !== false ? toPlayerIntent(ri) : { type: 'auto' };
        }
      }
      if (intentsMap) {
        const expected = resolveTurn(prev, intentsMap);
        const posMismatch = expected.players.some((ep) => {
          const ap = gameState.players.find((gp) => gp.id === ep.id);
          return !ap || ap.pos.x !== ep.pos.x || ap.pos.y !== ep.pos.y;
        });
        if (
          expected.turn !== gameState.turn ||
          expected.status !== gameState.status ||
          expected.winnerId !== gameState.winnerId ||
          posMismatch
        ) {
          setDesyncWarning(true);
        } else {
          setDesyncWarning(false);
        }
      }
    }
    prevGameStateRef.current = gameState;

    // Accumulate pen usage for Most Used Pen in MatchResultModal
    if (gameState.turn > penCountedTurnRef.current) {
      penCountedTurnRef.current = gameState.turn;
      for (const act of Object.values(gameState.lastTurnActions ?? {})) {
        if (act.type === 'draw' && act.penId) {
          penUsageCountsRef.current[act.penId] = (penUsageCountsRef.current[act.penId] ?? 0) + 1;
        }
      }
    }
  }, [room, gameState]);

  // Accumulate match log entries across turns from gameState.lastTurnActions
  useEffect(() => {
    if (!gameState) return;
    const actions = Object.values(gameState.lastTurnActions ?? {});
    if (actions.length === 0) {
      if (gameState.turn === 1 && loggedTurnRef.current !== 0) {
        loggedTurnRef.current = 0;
        setLogEntries([]);
      }
      return;
    }
    const resolvedTurn = Math.max(
      1,
      gameState.turn - (gameState.status === 'finished' ? 0 : 1)
    );
    if (loggedTurnRef.current >= resolvedTurn) return;
    loggedTurnRef.current = resolvedTurn;

    const newEntries: MatchLogEntry[] = actions.map((act, idx) => {
      const p = gameState.players.find((pl) => pl.id === act.playerId);
      const seatIndex = p?.seatIndex ?? 0;
      const playerName = p?.name ?? act.playerId;

      let text = '';
      let coordLabel = act.affected?.coordLabel;
      const cells: Coord[] = act.affected?.cells ? [...act.affected.cells] : [];
      const edges: EdgeCoord[] = act.affected?.edges ? [...act.affected.edges] : [];

      if (act.type === 'move') {
        const dirText = act.direction ? dict.match[act.direction] : dict.match.moveAction;
        text = `${dict.match.moveAction}: ${dirText}`;
      } else if (act.type === 'auto') {
        const dirText = act.direction ? dict.match[act.direction] : dict.match.autoMovedDir;
        text = `${dict.match.autoMovedDir}: ${dirText}`;
      } else if (act.type === 'forfeit') {
        text = dict.match.matchForfeited;
      } else {
        const penName = act.penId
          ? dict.pens[act.penId]?.name ?? act.penId
          : dict.match.drawAction;
        text = penName;
        if (act.target && cells.length === 0) cells.push(act.target);
        if (act.targetEdge && edges.length === 0) edges.push(act.targetEdge);
      }

      if (!coordLabel) {
        if (cells.length > 0) coordLabel = cells.map(formatChessCoord).join(', ');
        else if (edges.length > 0) coordLabel = edges.map(formatChessEdge).join(', ');
      }

      return {
        id: `t${resolvedTurn}-${act.playerId}-${idx}`,
        turn: resolvedTurn,
        playerId: act.playerId,
        playerName,
        seatIndex,
        text,
        penId: act.penId,
        coordLabel,
        coords: cells.length > 0 ? cells : undefined,
        edges: edges.length > 0 ? edges : undefined,
      };
    });

    setLogEntries((prev) => [...prev, ...newEntries]);
  }, [gameState, dict]);

  // Track revealed pens per player across the match (fog-of-war deck support)
  useEffect(() => {
    if (!gameState) return;
    const isFreshMatch =
      gameState.turn <= 1 && Object.keys(gameState.lastTurnActions ?? {}).length === 0;
    setRevealedPensByPlayer((prev) => {
      const base: Record<string, PenId[]> = isFreshMatch ? {} : { ...prev };
      let changed = isFreshMatch && Object.keys(prev).length > 0;
      for (const p of gameState.players) {
        const existing = base[p.id] ?? [];
        const nextSet = new Set<PenId>(existing);
        const beforeSize = nextSet.size;
        if (p.currentPen) nextSet.add(p.currentPen);
        const actionPen = gameState.lastTurnActions?.[p.id]?.penId;
        if (actionPen) nextSet.add(actionPen);
        if (nextSet.size !== beforeSize || !(p.id in base)) {
          base[p.id] = Array.from(nextSet);
          changed = true;
        }
      }
      return changed ? base : prev;
    });
  }, [gameState]);

  const isPausedByModal = modalOpen && room?.mode !== 'online';
  const pausedRef = useRef(false);
  pausedRef.current = isPausedByModal;

  // Turn countdown timer (60s per turn from ECONOMY_CONFIG.match.turnDurationSeconds) with soft tick in last 3s (#33)
  useEffect(() => {
    if (!gameState || gameState.status !== 'playing' || isAnimating) return;
    const currentTurn = gameState.turn;
    turnStartRef.current = Date.now();
    setTimer({ turn: currentTurn, secondsLeft: turnDurationSeconds });

    const interval = setInterval(() => {
      if (pausedRef.current) return;
      setTimer((prev) => {
        if (prev.turn !== currentTurn) return prev;
        const nextSec = prev.secondsLeft - 1;
        if (nextSec <= 3 && nextSec > 0) {
          soundEngine.play('tick');
        }
        if (nextSec <= 0) {
          clearInterval(interval);
          return { turn: currentTurn, secondsLeft: 0 };
        }
        return { turn: currentTurn, secondsLeft: nextSec };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [gameState?.turn, gameState?.status, isAnimating, turnDurationSeconds]);

  // Clear bot thinking timers on unmount or turn change
  useEffect(() => {
    return () => {
      botTimersRef.current.forEach((t) => clearTimeout(t));
      botTimersRef.current = [];
    };
  }, [gameState?.turn, gameState?.status]);

  // Host submits Bot AI intents with realistic 2,000-6,000ms thinking delay
  useEffect(() => {
    if (!room || !isHost || !gameState || gameState.status !== 'playing' || isAnimating) return;
    if (botSubmittedTurnRef.current === gameState.turn) return;

    const botsToSubmit = gameState.players.filter(
      (p) => p.isBot && !p.eliminated && room.intents[p.id]?.turn !== gameState.turn
    );
    if (botsToSubmit.length === 0) return;

    botSubmittedTurnRef.current = gameState.turn;
    const activeTurn = gameState.turn;
    const roomCodeVal = room.code;

    for (const bot of botsToSubmit) {
      const res = chooseBotIntent(
        gameState,
        bot.id,
        rngRef.current,
        room.botDifficulty ?? 'normal'
      );
      rngRef.current = res.nextState;
      const intent = res.intent;
      const delayMs = 800 + ((activeTurn * 997 + bot.seatIndex * 1301) % 1100);

      const t = setTimeout(() => {
        if (intent.type === 'draw') {
          void roomService.submitIntent(roomCodeVal, {
            playerId: bot.id,
            seatIndex: bot.seatIndex,
            turn: activeTurn,
            type: 'draw',
            target: intent.targetCell,
            secondaryCell: intent.secondaryCell,
            targetEdge: intent.targetEdge,
            customEdges: intent.customEdges,
            direction: intent.direction,
            dashSteps: intent.dashSteps,
            predictedAction: intent.predictedAction,
            targetPlayerId: intent.targetPlayerId,
            secondaryMove: intent.secondaryMove,
            isBot: true,
            submittedAt: Date.now(),
          });
        } else if (intent.type === 'move') {
          void roomService.submitIntent(roomCodeVal, {
            playerId: bot.id,
            seatIndex: bot.seatIndex,
            turn: activeTurn,
            type: 'move',
            direction: intent.direction,
            isBot: true,
            submittedAt: Date.now(),
          });
        }
      }, delayMs);
      botTimersRef.current.push(t);
    }
  }, [room, isHost, gameState, isAnimating]);

  // Short reveal grace timeout after turn timer expires in online mode
  useEffect(() => {
    if (!room || !isHost || !gameState || gameState.status !== 'playing' || isAnimating) return;
    if (room.mode !== 'online' || room.isOfflineFallback) return;
    if (timer.turn !== gameState.turn || timer.secondsLeft !== 0) return;

    const expiredTurn = gameState.turn;
    const t = setTimeout(() => {
      setRevealGraceTurn(expiredTurn);
    }, 2500);
    return () => clearTimeout(t);
  }, [room, isHost, gameState, isAnimating, timer]);

  // Reveal committed online intents once all active players have committed OR timer hits 0
  useEffect(() => {
    if (!room || !gameState || gameState.status !== 'playing' || isAnimating) return;
    if (room.mode !== 'online' || room.isOfflineFallback) return;

    const activePlayers = gameState.players.filter((p) => !p.eliminated);
    const allCommitted = activePlayers.every((p) => {
      const ri = room.intents[p.id];
      return ri?.turn === gameState.turn && Boolean(ri.commitHash || ri.revealed);
    });
    const timedOut = timer.turn === gameState.turn && timer.secondsLeft === 0;
    if (!allCommitted && !timedOut) return;

    const localKey = `${gameState.turn}_${viewerId}`;
    const localIntentDoc = room.intents[viewerId];
    const hasPendingLocal =
      (localIntentDoc?.turn === gameState.turn && localIntentDoc.revealed === false) ||
      pendingRevealRef.current?.turn === gameState.turn;
    if (hasPendingLocal && !revealedKeysRef.current.has(localKey)) {
      revealedKeysRef.current.add(localKey);
      const fallback = pendingRevealRef.current ?? undefined;
      pendingRevealRef.current = null;
      void roomService.revealStoredIntent(room.code, gameState.turn, viewerId, fallback);
    }

    if (isHost) {
      for (const p of activePlayers) {
        if (!p.isBot) continue;
        const botIntentDoc = room.intents[p.id];
        const botKey = `${gameState.turn}_${p.id}`;
        if (
          botIntentDoc?.turn === gameState.turn &&
          botIntentDoc.revealed === false &&
          !revealedKeysRef.current.has(botKey)
        ) {
          revealedKeysRef.current.add(botKey);
          void roomService.revealStoredIntent(room.code, gameState.turn, p.id);
        }
      }
    }
  }, [room, isHost, gameState, isAnimating, timer, viewerId]);

  // Host resolves turn only after all committed intents are revealed (or after short reveal grace timeout)
  useEffect(() => {
    if (!room || !isHost || !gameState || gameState.status !== 'playing' || isAnimating) return;
    if (resolvingTurnRef.current === gameState.turn) return;

    const isOnline = room.mode === 'online' && !room.isOfflineFallback;
    const activePlayers = gameState.players.filter((p) => !p.eliminated);
    const allRevealed = activePlayers.every((p) => {
      const ri = room.intents[p.id];
      if (!ri || ri.turn !== gameState.turn) return false;
      return isOnline ? ri.revealed === true : ri.revealed !== false;
    });
    const timedOut = timer.turn === gameState.turn && timer.secondsLeft === 0;
    const committedPlayers = activePlayers.filter(
      (p) => room.intents[p.id]?.turn === gameState.turn
    );
    const allCommittedRevealed = committedPlayers.every((p) =>
      isOnline ? room.intents[p.id]?.revealed === true : room.intents[p.id]?.revealed !== false
    );
    const graceExpired = !isOnline || revealGraceTurn === gameState.turn;

    if (!allRevealed && !(timedOut && (allCommittedRevealed || graceExpired))) return;

    resolvingTurnRef.current = gameState.turn;

    const verifyAndResolve = async () => {
      const intentsMap: Record<PlayerId, PlayerIntent> = {};
      for (const p of activePlayers) {
        const submitted = room.intents[p.id];
        const isRevealed =
          submitted &&
          submitted.turn === gameState.turn &&
          (isOnline ? submitted.revealed === true : submitted.revealed !== false);
        if (!isRevealed || !submitted) {
          intentsMap[p.id] = { type: 'auto' };
          continue;
        }
        if (isOnline && !p.isBot) {
          const canonicalJson = submitted.intentJson ?? serializeIntentPayload(submitted);
          const expectedHash = await sha256Hex(
            `${submitted.turn}:${canonicalJson}:${submitted.salt ?? ''}`
          );
          if (!submitted.commitHash || expectedHash !== submitted.commitHash) {
            intentsMap[p.id] = { type: 'auto' };
            continue;
          }
          try {
            const parsed = JSON.parse(canonicalJson) as Partial<RoomTurnIntent>;
            intentsMap[p.id] = toPlayerIntent({ ...submitted, ...parsed });
          } catch {
            intentsMap[p.id] = { type: 'auto' };
          }
        } else {
          intentsMap[p.id] = toPlayerIntent(submitted);
        }
      }

      try {
        const nextState = resolveTurn(gameState, intentsMap);
        const committed = await roomService.commitHostResolution(room.code, {
          nextTurn: nextState.turn,
          matchStateJson: JSON.stringify(nextState),
          finished: nextState.status === 'finished',
          expectedTurn: gameState.turn,
          lastTurnIntentsJson: JSON.stringify(intentsMap),
        });
        if (!committed && resolvingTurnRef.current === gameState.turn) {
          resolvingTurnRef.current = -1;
        }
      } catch {
        if (resolvingTurnRef.current === gameState.turn) {
          resolvingTurnRef.current = -1;
        }
      }
    };

    void verifyAndResolve();
  }, [room, isHost, gameState, isAnimating, timer, revealGraceTurn]);

  // Tug-of-War 5s round timeout (triggers reveal in online mode)
  useEffect(() => {
    if (!room || !gameState || gameState.status !== 'tug_of_war' || !gameState.tugOfWar) {
      setTugTimedOutKey(null);
      setTugRevealGraceKey(null);
      return;
    }
    const tugKey = `${gameState.turn}:${gameState.tugOfWar.round}`;
    const t = setTimeout(() => {
      setTugTimedOutKey(tugKey);
    }, 5000);
    return () => clearTimeout(t);
  }, [room?.code, gameState?.turn, gameState?.status, gameState?.tugOfWar?.round]);

  // Tug-of-War reveal phase (human contender reveals when all committed OR 5s timeout; host starts 2500ms grace timer)
  useEffect(() => {
    if (!room || !gameState || gameState.status !== 'tug_of_war' || !gameState.tugOfWar) return;
    if (room.mode !== 'online' || room.isOfflineFallback) return;

    const tow = gameState.tugOfWar;
    const tugKey = `${gameState.turn}:${tow.round}`;
    const metaMap = room.tugChoiceMeta ?? {};
    const allCommitted = tow.contenders.every((cid) =>
      Boolean(
        metaMap[cid]?.round === tow.round && (metaMap[cid]?.committed || metaMap[cid]?.revealed)
      )
    );
    const timedOut = tugTimedOutKey === tugKey;
    if (!allCommitted && !timedOut) return;

    if (tow.contenders.includes(viewerId) && !revealedTugKeysRef.current.has(tugKey)) {
      const localCommitted =
        localCommittedTugRef.current?.key === tugKey ? localCommittedTugRef.current.choice : undefined;
      const myMeta = metaMap[viewerId];
      if ((myMeta?.committed && !myMeta.revealed) || localCommitted) {
        revealedTugKeysRef.current.add(tugKey);
        void roomService.revealTugChoice(room.code, tow.round, viewerId, localCommitted);
      }
    }

    if (isHost && tugRevealGraceKey !== tugKey) {
      const t = setTimeout(() => {
        setTugRevealGraceKey(tugKey);
      }, 2500);
      return () => clearTimeout(t);
    }
  }, [room, isHost, gameState, viewerId, tugTimedOutKey, tugRevealGraceKey]);

  // Host handles Tug of War bot choices, SHA-256 verification, & resolution
  useEffect(() => {
    if (!room || !isHost || !gameState || gameState.status !== 'tug_of_war' || !gameState.tugOfWar) {
      if (gameState?.status !== 'tug_of_war') {
        resolvingTugKeyRef.current = null;
      }
      return;
    }

    const tow = gameState.tugOfWar;
    const tugKey = `${gameState.turn}:${tow.round}`;
    if (resolvingTugKeyRef.current === tugKey) {
      return;
    }

    const allChoices: TugOfWarChoice[] = ['circle', 'dot', 'line'];
    const isOnline = room.mode === 'online' && !room.isOfflineFallback;

    for (const cid of tow.contenders) {
      const p = gameState.players.find((pl) => pl.id === cid);
      const botDone = Boolean(room.tugChoiceMeta?.[cid]?.revealed || room.tugChoices[cid]);
      if (p?.isBot && !botDone) {
        const pick = allChoices[Math.floor(Math.random() * allChoices.length)];
        void roomService.submitBotTugChoice(room.code, cid, pick, tow.round);
        return;
      }
    }

    const allRevealed = tow.contenders.every((cid) =>
      isOnline
        ? Boolean(room.tugChoiceMeta?.[cid]?.revealed && room.tugChoices[cid])
        : Boolean(room.tugChoices[cid])
    );
    const graceExpired = isOnline && tugRevealGraceKey === tugKey;
    if (!allRevealed && !graceExpired) return;

    resolvingTugKeyRef.current = tugKey;

    const verifyAndResolveTug = async () => {
      const verifiedChoices: Record<string, TugOfWarChoice> = {};
      for (const cid of tow.contenders) {
        const p = gameState.players.find((pl) => pl.id === cid);
        const choice = room.tugChoices[cid];
        if (!choice) continue;

        if (isOnline && !p?.isBot) {
          const meta = room.tugChoiceMeta?.[cid];
          if (!meta?.revealed || !meta.commitHash) continue;
          const expected = await sha256Hex(`${tow.round}:${choice}:${meta.salt ?? ''}`);
          if (expected !== meta.commitHash) continue;
        }
        verifiedChoices[cid] = choice;
      }

      const nextState = resolveTugOfWar(gameState, verifiedChoices);
      const ok = await roomService
        .commitHostResolution(room.code, {
          nextTurn: nextState.turn,
          matchStateJson: JSON.stringify(nextState),
          finished: nextState.status === 'finished',
          expectedTurn: gameState.turn,
        })
        .catch(() => false);
      if (!ok && resolvingTugKeyRef.current === tugKey) {
        resolvingTugKeyRef.current = null;
      }
    };

    void verifyAndResolveTug();
  }, [room, isHost, gameState, tugRevealGraceKey]);

  // Host immediately forfeits any active human opponent who left rooms/{code}/players in Online mode
  useEffect(() => {
    if (!room || room.mode !== 'online' || room.isOfflineFallback || !isHost || !gameState) return;
    if (gameState.status !== 'playing' && gameState.status !== 'tug_of_war') return;

    const presentIds = new Set(
      room.seats.filter((s): s is RoomSeat => s !== null).map((s) => s.playerId)
    );
    if (!presentIds.has(localPlayerId)) return;

    const missingHumans = gameState.players.filter(
      (p) => !p.isBot && !p.eliminated && !presentIds.has(p.id)
    );
    if (missingHumans.length === 0) return;

    const forfeitKey = `${gameState.turn}:${missingHumans.map((p) => p.id).join(',')}`;
    if (forfeitedMissingRef.current === forfeitKey) return;
    forfeitedMissingRef.current = forfeitKey;

    let updatedState = gameState;
    for (const mp of missingHumans) {
      updatedState = forfeitPlayer(updatedState, mp.id);
    }
    if (updatedState !== gameState) {
      void roomService.commitHostResolution(room.code, {
        nextTurn: updatedState.turn,
        matchStateJson: JSON.stringify(updatedState),
        finished: updatedState.status === 'finished',
        expectedTurn: gameState.turn,
      });
    }
  }, [room, isHost, gameState, localPlayerId]);

  // Local 5s tick (0 Firestore reads): detect stale opponents (>30s warning, >=90s host auto-forfeit)
  useEffect(() => {
    if (!room || room.mode !== 'online' || room.isOfflineFallback || !gameState) {
      setStaleOpponents([]);
      return;
    }
    if (gameState.status !== 'playing' && gameState.status !== 'tug_of_war') {
      setStaleOpponents([]);
      return;
    }

    const evaluateStale = () => {
      const now = Date.now();
      const warnings: Array<{ name: string; secondsRemaining: number }> = [];
      const toForfeit: PlayerId[] = [];

      for (const p of gameState.players) {
        if (p.isBot || p.eliminated || p.id === localPlayerId) continue;
        const seat = room.seats.find((s) => s?.playerId === p.id);
        if (!seat?.lastSeen) continue;
        const elapsed = now - seat.lastSeen;
        if (elapsed >= DISCONNECT_FORFEIT_MS) {
          toForfeit.push(p.id);
        } else if (elapsed > DISCONNECT_WARNING_MS) {
          warnings.push({
            name: p.name,
            secondsRemaining: Math.max(1, Math.ceil((DISCONNECT_FORFEIT_MS - elapsed) / 1000)),
          });
        }
      }

      setStaleOpponents(warnings);

      if (isHost && toForfeit.length > 0) {
        const key = `${gameState.turn}:${toForfeit.join(',')}`;
        if (staleForfeitedKeyRef.current === key) return;
        staleForfeitedKeyRef.current = key;

        let updatedState = gameState;
        for (const pid of toForfeit) {
          updatedState = forfeitPlayer(updatedState, pid);
        }
        if (updatedState !== gameState) {
          telemetryService.logMatchAbortedOrForfeit({
            turn: gameState.turn,
            reason: 'stale_disconnect',
            isLocalPlayer: false,
            hasBots: matchHasBots(gameState),
          });
          void roomService.commitHostResolution(room.code, {
            nextTurn: updatedState.turn,
            matchStateJson: JSON.stringify(updatedState),
            finished: updatedState.status === 'finished',
            expectedTurn: gameState.turn,
          });
        }
      }
    };

    evaluateStale();
    const interval = setInterval(evaluateStale, 5000);
    return () => clearInterval(interval);
  }, [room, gameState, isHost, localPlayerId]);

  // S6 Telemetry: turn action resolution, timeout auto, afk_3 elimination, and tug_of_war_resolved
  useEffect(() => {
    if (!gameState) return;
    const prevState = prevGameStateRef.current;

    if (
      prevState?.status === 'tug_of_war' &&
      gameState.status === 'finished' &&
      !tugTelemetryLoggedRef.current
    ) {
      tugTelemetryLoggedRef.current = true;
      telemetryService.logTugOfWarResolved({
        reason: prevState.tugOfWar?.reason ?? 'center_tie',
        rounds: prevState.tugOfWar?.round ?? 1,
        contendersCount: prevState.tugOfWar?.contenders.length ?? 2,
        didWin: gameState.winnerId === viewerId,
      });
    } else if (gameState.status !== 'finished') {
      tugTelemetryLoggedRef.current = false;
    }

    const actions = gameState.lastTurnActions ?? {};
    const resolvedTurn = Math.max(
      1,
      gameState.turn - (gameState.status === 'finished' ? 0 : 1)
    );
    if (Object.keys(actions).length > 0 && telemetryTurnRef.current < resolvedTurn) {
      telemetryTurnRef.current = resolvedTurn;
      const myAction = actions[viewerId];
      const events = gameState.lastTurnEvents ?? [];

      if (myAction?.type === 'auto') {
        const vp = gameState.players.find((p) => p.id === viewerId);
        telemetryService.logTurnTimeoutAuto({
          turn: resolvedTurn,
          consecutiveAfk: vp?.consecutiveAfk ?? 0,
        });
      } else if (myAction && (myAction.type === 'move' || myAction.type === 'draw')) {
        const pending =
          pendingTurnActionRef.current?.turn === resolvedTurn
            ? pendingTurnActionRef.current
            : null;
        const wasted = events.some(
          (ev) =>
            (ev.type === 'draw_blocked_exit_law' && ev.by === viewerId) ||
            (ev.type === 'move_bounced' && ev.playerId === viewerId)
        );
        telemetryService.logTurnAction({
          turn: resolvedTurn,
          actionType: pending?.actionType ?? myAction.type,
          penId: pending?.penId ?? myAction.penId,
          selectionTimeMs: pending?.selectionTimeMs ?? 0,
          wasted,
          rechooseCount: pending?.rechooseCount ?? 0,
        });
        if (pending) {
          pendingTurnActionRef.current = null;
        }
      }

      for (const ev of events) {
        if (ev.type === 'player_eliminated' && ev.reason === 'afk') {
          telemetryService.logMatchAbortedOrForfeit({
            turn: resolvedTurn,
            reason: 'afk_3',
            isLocalPlayer: ev.playerId === viewerId,
            hasBots: matchHasBots(gameState),
          });
        }
      }
    }
  }, [gameState, viewerId]);

  // Record match reward & telemetry once when finished
  useEffect(() => {
    if (!gameState || gameState.status !== 'finished' || rewardRecordedRef.current) return;
    rewardRecordedRef.current = true;

    const localPlayer = gameState.players.find((p) => p.id === localPlayerId);
    const isForfeited = Boolean(
      localPlayer?.eliminated || (localPlayer as { forfeited?: boolean } | undefined)?.forfeited
    );
    if (isForfeited) {
      setLocalForfeited(true);
    }
    const won = !isForfeited && gameState.winnerId === localPlayerId;
    const res = profileService.recordMatchReward({
      won,
      forfeited: isForfeited,
      turnsPlayed: gameState.turn,
      mode: room?.mode,
      players: gameState.players.length,
      hasBots: matchHasBots(gameState),
      winReason: gameState.winReason,
    });
    telemetryService.logMatchEnd({
      mode: room?.mode ?? 'bot',
      players: gameState.players.length,
      turns: gameState.turn,
      won,
    });
    setRewardResult(res);
    if (won) {
      soundEngine.play('win');
    }
  }, [gameState, room?.mode, localPlayerId]);

  const lockedPlayerIds = useMemo(() => {
    const set = new Set<PlayerId>();
    if (!room || !gameState) return set;
    for (const p of gameState.players) {
      if (room.intents[p.id]?.turn === gameState.turn) {
        set.add(p.id);
      }
    }
    return set;
  }, [room, gameState]);

  const isLocked = lockedPlayerIds.has(viewerId);

  const canConfirm = useMemo(() => {
    if (!viewerPlayer || isLocked || isAnimating || actionMode === null) return false;
    if (actionMode === 'move') {
      return canMove && selectedMoveDirection !== null;
    }
    const pen = PENS[viewerPlayer.currentPen];
    if (
      pen.id !== 'giai_an' &&
      ((viewerPlayer.silencedTurns && viewerPlayer.silencedTurns > 0 && !viewerPlayer.silencedJustApplied) ||
        (viewerPlayer.stunnedTurns && viewerPlayer.stunnedTurns > 0 && !viewerPlayer.stunnedJustApplied))
    ) {
      return false;
    }
    switch (pen.targetType) {
      case 'none':
        return true;
      case 'direction':
        return selectedDirection !== null;
      case 'cell':
        return selectedCell !== null;
      case 'two_cells':
        return selectedCell !== null && selectedSecondaryCell !== null;
      case 'cell_and_direction':
        return selectedCell !== null && selectedDirection !== null;
      case 'edge':
        return selectedEdge !== null;
      case 'edge_path':
        return selectedCustomEdges.length > 0;
      case 'edge_and_direction':
        return selectedEdge !== null && selectedDirection !== null;
      case 'player':
      case 'player_and_action':
        return selectedTargetPlayerId !== null;
    }
  }, [
    viewerPlayer,
    isLocked,
    isAnimating,
    actionMode,
    canMove,
    selectedMoveDirection,
    selectedDirection,
    selectedCell,
    selectedSecondaryCell,
    selectedEdge,
    selectedCustomEdges,
    selectedTargetPlayerId,
  ]);

  const handleConfirm = useCallback(() => {
    if (!room || !gameState || !viewerPlayer || !canConfirm || actionMode === null) return;
    soundEngine.play('lock');
    soundEngine.vibrate(15);
    pendingTurnActionRef.current = {
      turn: gameState.turn,
      actionType: actionMode,
      penId: actionMode === 'draw' ? viewerPlayer.currentPen : undefined,
      selectionTimeMs: Date.now() - turnStartRef.current,
      rechooseCount: rechooseCountRef.current,
    };

    const hasMaLuong = Boolean(
      viewerPlayer.canMoveAndDraw && !viewerPlayer.canMoveAndDrawJustApplied && canMove
    );
    const intentPayload: RoomTurnIntent & { secondaryMove?: Direction } =
      actionMode === 'move' && selectedMoveDirection
        ? {
            playerId: viewerPlayer.id,
            seatIndex: viewerPlayer.seatIndex,
            turn: gameState.turn,
            type: 'move',
            direction: selectedMoveDirection,
            submittedAt: Date.now(),
          }
        : {
            playerId: viewerPlayer.id,
            seatIndex: viewerPlayer.seatIndex,
            turn: gameState.turn,
            type: 'draw',
            target: selectedCell ?? undefined,
            secondaryCell: selectedSecondaryCell ?? undefined,
            targetEdge: selectedEdge ?? undefined,
            customEdges: selectedCustomEdges.length > 0 ? selectedCustomEdges : undefined,
            direction: selectedDirection ?? undefined,
            predictedAction:
              viewerPlayer.currentPen === 'thay_boi' || viewerPlayer.currentPen === 'tinh_ban'
                ? selectedPredictedAction
                : undefined,
            targetPlayerId: selectedTargetPlayerId ?? undefined,
            secondaryMove: hasMaLuong && selectedMoveDirection ? selectedMoveDirection : undefined,
            submittedAt: Date.now(),
          };

    pendingRevealRef.current = intentPayload;
    void roomService.submitIntent(room.code, intentPayload);
  }, [
    room,
    gameState,
    viewerPlayer,
    canConfirm,
    actionMode,
    selectedMoveDirection,
    selectedCell,
    selectedSecondaryCell,
    selectedEdge,
    selectedCustomEdges,
    selectedDirection,
    selectedPredictedAction,
    selectedTargetPlayerId,
  ]);

  const handleUnlockChoice = useCallback(() => {
    if (!room || !gameState || isAnimating) return;
    if (timer.turn === gameState.turn && timer.secondsLeft <= 0) return;
    pendingRevealRef.current = null;
    revealedKeysRef.current.delete(`${gameState.turn}_${viewerId}`);
    void roomService.clearIntent(room.code, viewerId);
  }, [room, gameState, isAnimating, timer, viewerId]);

  const handleExitToHome = useCallback(async () => {
    if (room) {
      await roomService.leaveRoom(room.code, localPlayerId);
    }
    onExitMatch('home');
  }, [room, localPlayerId, onExitMatch]);

  const handleLeaveMatch = useCallback(() => {
    if (gameState && gameState.status !== 'finished') {
      telemetryService.logMatchAbortedOrForfeit({
        turn: gameState.turn,
        reason: 'leave_btn',
        isLocalPlayer: true,
        hasBots: matchHasBots(gameState),
      });
      if (!rewardRecordedRef.current) {
        rewardRecordedRef.current = true;
        const res = profileService.recordMatchReward({
          won: false,
          forfeited: true,
          turnsPlayed: gameState.turn,
          mode: room?.mode,
          players: gameState.players.length,
          hasBots: matchHasBots(gameState),
          winReason: gameState.winReason,
        });
        setRewardResult(res);
      }
      if (room?.mode === 'online' && !room.isOfflineFallback) {
        void roomService.leaveRoom(room.code, localPlayerId);
      }
      const nextForfeited = forfeitPlayer(gameState, viewerId);
      setForfeitedState({ ...nextForfeited, status: 'finished' });
      setLocalForfeited(true);
      return;
    }
    void handleExitToHome();
  }, [gameState, room, localPlayerId, viewerId, handleExitToHome]);

  const handlePlayAgain = useCallback(async () => {
    if (!room) {
      onExitMatch('home');
      return;
    }
    await roomService.playAgain(room.code);
    onExitMatch('lobby');
  }, [room, onExitMatch]);

  const handlePingAction = useCallback((coord?: Coord, edge?: EdgeCoord) => {
    setPingTarget({ coord, edge });
    setTimeout(() => {
      setPingTarget(null);
    }, 1500);
  }, []);

  const chatMessageItems: ChatMessageItem[] = useMemo(
    () =>
      chatMessages.map((m) => ({
        id: m.id,
        senderId: m.playerId,
        senderName: m.playerName,
        seatIndex: m.playerColorIndex,
        text: m.text,
        timestamp: m.createdAt,
      })),
    [chatMessages]
  );

  const handleSendChat = useCallback(
    (text: string) => {
      if (!room) return;
      const senderId = viewerPlayer?.id ?? localPlayerId;
      const senderName = viewerPlayer?.name ?? profile.displayName;
      const seatIndex = viewerPlayer?.seatIndex ?? 0;
      void roomService.sendChatMessage(room.code, {
        playerId: senderId,
        playerName: senderName,
        playerColorIndex: seatIndex,
        text,
      });
    },
    [room, viewerPlayer, localPlayerId, profile.displayName]
  );

  const mostUsedPen: PenId | null = useMemo(() => {
    let bestPen: PenId | null = null;
    let bestCount = 0;
    for (const [pid, count] of Object.entries(penUsageCountsRef.current)) {
      if ((count ?? 0) > bestCount) {
        bestCount = count ?? 0;
        bestPen = pid as PenId;
      }
    }
    return bestPen;
  }, [gameState?.status]);

  const displayGameState: GameState | null = useMemo(() => {
    if (localForfeited && forfeitedState) {
      return forfeitedState;
    }
    return gameState;
  }, [gameState, localForfeited, forfeitedState]);

  useEffect(() => {
    const isEnded = displayGameState?.status === 'finished';
    musicEngine.setDuck('match_finished', isEnded ? 0.45 : null);
    return () => {
      musicEngine.setDuck('match_finished', null);
    };
  }, [displayGameState?.status]);

  const committedTugPlayerIds = useMemo(() => {
    const set = new Set<PlayerId>();
    if (!room || !displayGameState?.tugOfWar) return set;
    const round = displayGameState.tugOfWar.round;
    if (room.tugChoiceMeta && Object.keys(room.tugChoiceMeta).length > 0) {
      for (const [pid, meta] of Object.entries(room.tugChoiceMeta)) {
        if (meta.round === round && (meta.committed || meta.revealed)) {
          set.add(pid);
        }
      }
    } else {
      for (const pid of Object.keys(room.tugChoices ?? {})) {
        set.add(pid);
      }
    }
    if (localCommittedTugRef.current?.key === `${displayGameState.turn}:${round}`) {
      set.add(viewerId);
    }
    return set;
  }, [room, displayGameState?.turn, displayGameState?.tugOfWar, viewerId]);

  if (!room || !displayGameState) {
    return (
      <div
        style={{
          height: '100dvh',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
        }}
      >
        <div
          className="cozy-card cozy-surface-soft"
          style={{
            padding: '24px',
            textAlign: 'center',
            maxWidth: '340px',
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <ViTraceMascot mood="loading" size={88} />
          <p className="text-title" style={{ margin: 0 }}>
            {dict.app.loading}
          </p>
          {showSlowLoadingExit && (
            <button
              type="button"
              className="cozy-btn"
              style={{
                minHeight: '44px',
                border: 'none',
                background: 'transparent',
                boxShadow: 'none',
                color: 'var(--ink-2)',
              }}
              onClick={() => onExitMatch('home')}
            >
              {dict.match.backToHome}
            </button>
          )}
        </div>
      </div>
    );
  }

  const displaySeconds = timer.turn === displayGameState.turn ? timer.secondsLeft : turnDurationSeconds;
  const hasMaLuongMoveAndDraw = Boolean(
    viewerPlayer &&
      viewerPlayer.canMoveAndDraw &&
      !viewerPlayer.canMoveAndDrawJustApplied &&
      canMove &&
      !isLocked &&
      !isAnimating &&
      displayGameState.status === 'playing'
  );
  const currentHandoverKey = `${displayGameState.turn}:${viewerId}`;
  const showPassHandover =
    room.mode === 'pass_and_play' &&
    displayGameState.status === 'playing' &&
    !isAnimating &&
    !isLocked &&
    Boolean(viewerPlayer) &&
    handoverAcceptedKey !== currentHandoverKey;

  return (
    <>
      <MatchHud
        gameState={displayGameState}
        viewerId={viewerId}
        secondsLeft={displaySeconds}
        maxSeconds={turnDurationSeconds}
        isRookieTimer={false}
        isAnimating={isAnimating}
        lockedPlayerIds={lockedPlayerIds}
        actionMode={actionMode}
        selectedMoveDirection={selectedMoveDirection}
        selectedCell={selectedCell}
        selectedSecondaryCell={selectedSecondaryCell}
        selectedEdge={selectedEdge}
        selectedDirection={selectedDirection}
        selectedTargetPlayerId={selectedTargetPlayerId}
        canMove={canMove}
        canConfirm={canConfirm}
        isLocked={isLocked}
        onSelectMode={(mode) => {
          setActionMode((prev) => (prev === mode ? null : mode));
          setSelectedMoveDirection(null);
          setSelectedCell(null);
          setSelectedSecondaryCell(null);
          setSelectedEdge(null);
          setSelectedCustomEdges([]);
          setSelectedDirection(null);
          setSelectedTargetPlayerId(null);
        }}
        onCancelSelection={() => {
          setActionMode(null);
          setSelectedMoveDirection(null);
          setSelectedCell(null);
          setSelectedEdge(null);
          setSelectedDirection(null);
          setSelectedTargetPlayerId(null);
        }}
        onConfirm={handleConfirm}
        onUnlockChoice={handleUnlockChoice}
        onRechoose={() => {
          rechooseCountRef.current += 1;
        }}
        onLeaveConfirm={() => void handleLeaveMatch()}
        onPingAction={handlePingAction}
        onModalOpenChange={setModalOpen}
        logEntries={logEntries}
        chatMessages={chatMessageItems}
        onSendChat={handleSendChat}
        onHoverLogCoords={setHoverOverlay}
        revealedPensByPlayer={revealedPensByPlayer}
        highlightedLegendaryPlayerIds={highlightedLegendaryPlayerIds}
      >
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
          {staleOpponents.length > 0 && (
            <div className="cozy-pill cozy-badge--epic" role="status">
              <span>
                {dict.match.opponentDisconnectedWarning
                  .replace('{names}', staleOpponents.map((s) => s.name).join(', '))
                  .replace(
                    '{sec}',
                    String(Math.min(...staleOpponents.map((s) => s.secondsRemaining)))
                  )}
              </span>
            </div>
          )}

          {desyncWarning && (
            <div className="cozy-pill cozy-badge--coral" role="alert">
              <span>
                {language === 'vi'
                  ? 'Cảnh báo lệch trạng thái với chủ phòng'
                  : 'Host state mismatch detected'}
              </span>
            </div>
          )}

          {hasMaLuongMoveAndDraw && actionMode === 'draw' && (
            <div
              className="cozy-card cozy-surface-soft"
              style={{
                width: '100%',
                maxWidth: 'var(--vitrace-board-size)',
                padding: '6px 10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                flexWrap: 'wrap',
                backgroundColor: 'var(--card)',
                border: '2px solid var(--epic)',
              }}
            >
              <span className="text-caption" style={{ fontWeight: 800, color: 'var(--ink)' }}>
                {language === 'vi'
                  ? 'Mã Lương: chọn hướng đi kèm (tùy chọn)'
                  : 'Ma Luong: bonus move direction (optional)'}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                {(
                  [
                    { dir: 'up', arrow: '▲' },
                    { dir: 'down', arrow: '▼' },
                    { dir: 'left', arrow: '◀' },
                    { dir: 'right', arrow: '▶' },
                  ] as const
                ).map(({ dir, arrow }) => {
                  const active = selectedMoveDirection === dir;
                  return (
                    <button
                      key={`maluong-${dir}`}
                      type="button"
                      className={`cozy-btn ${active ? 'cozy-btn--primary' : 'cozy-btn--secondary'}`}
                      style={{ minHeight: '44px', minWidth: '44px', padding: '0 8px', fontWeight: 800 }}
                      aria-pressed={active}
                      aria-label={dict.match[dir]}
                      onClick={() => {
                        soundEngine.play('click');
                        setSelectedMoveDirection((prev) => (prev === dir ? null : dir));
                      }}
                    >
                      {arrow}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {actionMode === 'draw' && viewerPlayer && !isLocked && (viewerPlayer.currentPen === 'thay_boi' || viewerPlayer.currentPen === 'tinh_ban' || viewerPlayer.currentPen === 'but_tuong') && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                marginBottom: '6px',
                flexWrap: 'wrap',
              }}
            >
              {(viewerPlayer.currentPen === 'thay_boi' || viewerPlayer.currentPen === 'tinh_ban') && (
                <>
                  <button
                    type="button"
                    className={`cozy-pill ${selectedPredictedAction === 'move' ? 'active' : ''}`}
                    onClick={() => setSelectedPredictedAction('move')}
                  >
                    {dict.match.moveAction}
                  </button>
                  <button
                    type="button"
                    className={`cozy-pill ${selectedPredictedAction === 'draw' ? 'active' : ''}`}
                    onClick={() => setSelectedPredictedAction('draw')}
                  >
                    {dict.match.drawAction}
                  </button>
                </>
              )}
              {viewerPlayer.currentPen === 'but_tuong' && (
                <button
                  type="button"
                  className="cozy-pill"
                  onClick={() => setSelectedCustomEdges([])}
                >
                  {selectedCustomEdges.length}/4 ({language === 'en' ? 'Reset' : 'Xóa chọn'})
                </button>
              )}
            </div>
          )}

          <GameBoard
            gameState={displayGameState}
            viewerId={viewerId}
            actionMode={actionMode}
            canMove={canMove}
            activePenId={viewerPlayer?.currentPen ?? 'chi'}
            selectedMoveDirection={selectedMoveDirection}
            selectedCell={selectedCell}
            selectedSecondaryCell={selectedSecondaryCell}
            selectedEdge={selectedEdge}
            selectedCustomEdges={selectedCustomEdges}
            selectedDirection={selectedDirection}
            selectedTargetPlayerId={selectedTargetPlayerId}
            pingedCoord={pingTarget?.coord ?? null}
            pingedEdge={pingTarget?.edge ?? null}
            highlightOverlay={hoverOverlay}
            skipAnimations={profile.skipAnimations}
            isLocked={isLocked}
            isAnimating={isAnimating}
            onSelectMoveDirection={(dir) => {
              soundEngine.play('click');
              setActionMode('move');
              setSelectedMoveDirection(dir);
            }}
            onSelectDrawCell={(coord) => {
              soundEngine.play('click');
              const penDef = PENS[viewerPlayer?.currentPen ?? 'chi'];
              if (penDef.targetType === 'two_cells') {
                if (!selectedCell) {
                  setSelectedCell(coord);
                  setSelectedSecondaryCell(null);
                } else if (selectedCell.x === coord.x && selectedCell.y === coord.y) {
                  setSelectedCell(null);
                  setSelectedSecondaryCell(null);
                } else {
                  setSelectedSecondaryCell(coord);
                }
              } else {
                setSelectedCell(coord);
                setSelectedSecondaryCell(null);
              }
              setSelectedEdge(null);
              setSelectedDirection(null);
            }}
            onSelectDrawEdge={(edge) => {
              soundEngine.play('click');
              const penDef = PENS[viewerPlayer?.currentPen ?? 'chi'];
              if (penDef.targetType === 'edge_path' && viewerPlayer) {
                setSelectedCustomEdges((prev) => {
                  const idx = prev.findIndex(
                    (e) => e.x === edge.x && e.y === edge.y && e.orientation === edge.orientation
                  );
                  if (idx !== -1) {
                    // Clicking an already-selected edge trims the tail from that edge onward
                    return prev.slice(0, idx);
                  }
                  if (prev.length >= 4) return prev;
                  if (prev.length === 0) {
                    if (edgeDistanceFromCell(viewerPlayer.pos, edge) > 0) return prev;
                    return [edge];
                  }
                  if (!edgesShareVertex(prev[prev.length - 1], edge)) return prev;
                  return [...prev, edge];
                });
              }
              setSelectedEdge(edge);
              setSelectedCell(null);
              setSelectedSecondaryCell(null);
              setSelectedDirection(null);
            }}
            onSelectDrawDirection={(dir) => {
              soundEngine.play('click');
              setSelectedDirection(dir);
            }}
            onSelectDrawPlayer={(pid) => {
              soundEngine.play('click');
              setSelectedTargetPlayerId(pid);
            }}
          />
        </div>
      </MatchHud>

      {showPassHandover && viewerPlayer && (
        <div
          className="cozy-modal-backdrop"
          role="dialog"
          aria-modal="true"
          style={{ zIndex: 1150 }}
        >
          <div className="cozy-modal" style={{ maxWidth: '380px', textAlign: 'center' }}>
            <div className="cozy-card-band">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '0 auto' }}>
                <PlayerShapeBadge seatIndex={viewerPlayer.seatIndex} size={18} />
                <h2 className="text-title">
                  {dict.match.passModalTitle
                    .replace('{turn}', String(displayGameState.turn))
                    .replace('{name}', viewerPlayer.name)}
                </h2>
              </div>
            </div>
            <div className="cozy-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px', alignItems: 'center' }}>
              <p className="text-body" style={{ margin: 0 }}>
                {dict.match.passModalDesc}
              </p>
              <button
                type="button"
                className="cozy-btn cozy-btn--primary cozy-btn--lg"
                style={{ minHeight: '44px', width: '100%' }}
                onClick={() => {
                  soundEngine.play('click');
                  setHandoverAcceptedKey(currentHandoverKey);
                }}
              >
                {dict.match.passHandoverBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {displayGameState.status === 'tug_of_war' && displayGameState.tugOfWar && (
        <TugOfWarModal
          tugOfWar={displayGameState.tugOfWar}
          players={displayGameState.players}
          localPlayerId={viewerId}
          submittedChoice={
            room.tugChoices[viewerId] ??
            (localCommittedTugRef.current?.key ===
            `${displayGameState.turn}:${displayGameState.tugOfWar.round}`
              ? localCommittedTugRef.current.choice
              : null)
          }
          tugChoices={room.tugChoices}
          committedPlayerIds={committedTugPlayerIds}
          onSubmitChoice={(choice) => {
            const round = displayGameState.tugOfWar?.round ?? 1;
            localCommittedTugRef.current = {
              key: `${displayGameState.turn}:${round}`,
              choice,
            };
            void roomService.commitTugChoice(room.code, viewerId, choice, round);
          }}
        />
      )}

      {displayGameState.status === 'finished' && (
        <MatchResultModal
          gameState={displayGameState}
          localPlayerId={localPlayerId}
          matchMode={room.mode}
          localForfeited={localForfeited}
          rewardResult={rewardResult}
          mostUsedPen={mostUsedPen}
          canPlayAgain={room.mode === 'online' || room.mode === 'bot' || room.mode === 'pass_and_play'}
          onPlayAgain={() => void handlePlayAgain()}
          onBackToHome={() => void handleExitToHome()}
          onGoToRoll={onGoToRoll}
        />
      )}

      <MatchVfxOverlay legendaryAlerts={legendaryAlerts} castCallouts={castCallouts} />
    </>
  );
};

export default MatchPage;
