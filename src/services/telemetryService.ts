import type { PenId } from '../config/i18n';

export type TelemetryActionType = 'move' | 'draw' | 'auto' | 'forfeit';

export interface TelemetrySessionStartEvent {
  kind: 'session_start';
  isReturning: boolean;
  fromInviteLink: boolean;
  viewportW: number;
  viewportH: number;
  theme: string;
  lang: string;
  at: number;
}

export interface TelemetryOnboardingCompletedEvent {
  kind: 'onboarding_completed';
  durationMs: number;
  changedDefaultName: boolean;
  at: number;
}

export interface TelemetryGuideFunnelEvent {
  kind: 'guide_funnel';
  stepIndex: number;
  totalSteps: number;
  action: 'open' | 'step' | 'complete' | 'close';
  durationMs: number;
  at: number;
}

export interface TelemetryLobbyLifecycleEvent {
  kind: 'lobby_lifecycle';
  role: 'host' | 'guest';
  roomCode: string;
  maxPlayers: number;
  botsAdded: number;
  playerCount: number;
  waitDurationMs: number;
  outcome: 'created' | 'joined' | 'started' | 'abandoned';
  at: number;
}

export interface TelemetryTurnActionEvent {
  kind: 'turn_action';
  turn: number;
  actionType: TelemetryActionType;
  penId?: PenId;
  selectionTimeMs: number;
  wasted?: boolean;
  rechooseCount: number;
  at: number;
}

export interface TelemetryTurnTimeoutAutoEvent {
  kind: 'turn_timeout_auto';
  turn: number;
  consecutiveAfk: number;
  at: number;
}

export interface TelemetryTugOfWarResolvedEvent {
  kind: 'tug_of_war_resolved';
  reason: string;
  rounds: number;
  contendersCount: number;
  didWin: boolean;
  at: number;
}

export interface TelemetryMatchAbortedOrForfeitEvent {
  kind: 'match_aborted_or_forfeit';
  turn: number;
  reason: 'leave_btn' | 'afk_3' | 'stale_disconnect';
  isLocalPlayer: boolean;
  hasBots: boolean;
  at: number;
}

export interface TelemetryGachaRollEvent {
  kind: 'gacha_roll';
  batchSize: 1 | 10;
  newCount: number;
  duplicateRefundTotal: number;
  inkAfter: number;
  collectionSize: number;
  at: number;
}

export interface TelemetryPostMatchCtaEvent {
  kind: 'post_match_cta';
  cta: 'play_again' | 'roll' | 'home' | 'review_board';
  won: boolean;
  winReason: string;
  hasBots: boolean;
  at: number;
}

export interface TelemetryMatchEvent {
  kind: 'match_end';
  mode: string;
  players: number;
  turns: number;
  won: boolean;
  at: number;
}

export type TelemetryEvent =
  | TelemetrySessionStartEvent
  | TelemetryOnboardingCompletedEvent
  | TelemetryGuideFunnelEvent
  | TelemetryLobbyLifecycleEvent
  | TelemetryTurnActionEvent
  | TelemetryTurnTimeoutAutoEvent
  | TelemetryTugOfWarResolvedEvent
  | TelemetryMatchAbortedOrForfeitEvent
  | TelemetryGachaRollEvent
  | TelemetryPostMatchCtaEvent
  | TelemetryMatchEvent;

export interface TelemetrySummary {
  totalTurns: number;
  totalMatches: number;
  drawRate: number;
  avgSelectionTimeMs: number;
  penUsage: Partial<Record<PenId, number>>;
  wastedPenCounts: Partial<Record<PenId, number>>;
}

const TELEMETRY_STORAGE_KEY = 'vitrace_telemetry_v1';
export const MAX_TELEMETRY_EVENTS = 1000;

class TelemetryService {
  private loadEvents(): TelemetryEvent[] {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(TELEMETRY_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? (parsed as TelemetryEvent[]) : [];
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  }

  private saveEvents(events: TelemetryEvent[]): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(
          TELEMETRY_STORAGE_KEY,
          JSON.stringify(events.slice(-MAX_TELEMETRY_EVENTS))
        );
      }
    } catch {
      // Ignore storage errors
    }
  }

  private pushEvent(event: TelemetryEvent): void {
    const events = this.loadEvents();
    events.push(event);
    this.saveEvents(events);
  }

  public logSessionStart(params: {
    isReturning: boolean;
    fromInviteLink: boolean;
    viewportW: number;
    viewportH: number;
    theme: string;
    lang: string;
  }): void {
    this.pushEvent({
      kind: 'session_start',
      isReturning: params.isReturning,
      fromInviteLink: params.fromInviteLink,
      viewportW: Math.max(0, Math.round(params.viewportW)),
      viewportH: Math.max(0, Math.round(params.viewportH)),
      theme: params.theme,
      lang: params.lang,
      at: Date.now(),
    });
  }

  public logOnboardingCompleted(params: {
    durationMs: number;
    changedDefaultName: boolean;
  }): void {
    this.pushEvent({
      kind: 'onboarding_completed',
      durationMs: Math.max(0, Math.round(params.durationMs)),
      changedDefaultName: params.changedDefaultName,
      at: Date.now(),
    });
  }

  public logGuideFunnel(params: {
    stepIndex: number;
    totalSteps: number;
    action: 'open' | 'step' | 'complete' | 'close';
    durationMs: number;
  }): void {
    this.pushEvent({
      kind: 'guide_funnel',
      stepIndex: params.stepIndex,
      totalSteps: params.totalSteps,
      action: params.action,
      durationMs: Math.max(0, Math.round(params.durationMs)),
      at: Date.now(),
    });
  }

  public logLobbyLifecycle(params: {
    role: 'host' | 'guest';
    roomCode: string;
    maxPlayers: number;
    botsAdded: number;
    playerCount: number;
    waitDurationMs: number;
    outcome: 'created' | 'joined' | 'started' | 'abandoned';
  }): void {
    this.pushEvent({
      kind: 'lobby_lifecycle',
      role: params.role,
      roomCode: params.roomCode,
      maxPlayers: params.maxPlayers,
      botsAdded: params.botsAdded,
      playerCount: params.playerCount,
      waitDurationMs: Math.max(0, Math.round(params.waitDurationMs)),
      outcome: params.outcome,
      at: Date.now(),
    });
  }

  public logTurnAction(params: {
    turn: number;
    actionType: TelemetryActionType;
    penId?: PenId;
    selectionTimeMs: number;
    wasted?: boolean;
    rechooseCount?: number;
  }): void {
    this.pushEvent({
      kind: 'turn_action',
      turn: params.turn,
      actionType: params.actionType,
      penId: params.penId,
      selectionTimeMs: Math.max(0, Math.round(params.selectionTimeMs)),
      wasted: params.wasted,
      rechooseCount: Math.max(0, Math.round(params.rechooseCount ?? 0)),
      at: Date.now(),
    });
  }

  public logTurnTimeoutAuto(params: {
    turn: number;
    consecutiveAfk: number;
  }): void {
    this.pushEvent({
      kind: 'turn_timeout_auto',
      turn: params.turn,
      consecutiveAfk: params.consecutiveAfk,
      at: Date.now(),
    });
  }

  public logTugOfWarResolved(params: {
    reason: string;
    rounds: number;
    contendersCount: number;
    didWin: boolean;
  }): void {
    this.pushEvent({
      kind: 'tug_of_war_resolved',
      reason: params.reason,
      rounds: params.rounds,
      contendersCount: params.contendersCount,
      didWin: params.didWin,
      at: Date.now(),
    });
  }

  public logMatchAbortedOrForfeit(params: {
    turn: number;
    reason: 'leave_btn' | 'afk_3' | 'stale_disconnect';
    isLocalPlayer: boolean;
    hasBots: boolean;
  }): void {
    this.pushEvent({
      kind: 'match_aborted_or_forfeit',
      turn: params.turn,
      reason: params.reason,
      isLocalPlayer: params.isLocalPlayer,
      hasBots: params.hasBots,
      at: Date.now(),
    });
  }

  public logGachaRoll(params: {
    batchSize: 1 | 10;
    newCount: number;
    duplicateRefundTotal: number;
    inkAfter: number;
    collectionSize: number;
  }): void {
    this.pushEvent({
      kind: 'gacha_roll',
      batchSize: params.batchSize,
      newCount: params.newCount,
      duplicateRefundTotal: params.duplicateRefundTotal,
      inkAfter: params.inkAfter,
      collectionSize: params.collectionSize,
      at: Date.now(),
    });
  }

  public logPostMatchCta(params: {
    cta: 'play_again' | 'roll' | 'home' | 'review_board';
    won: boolean;
    winReason: string;
    hasBots: boolean;
  }): void {
    this.pushEvent({
      kind: 'post_match_cta',
      cta: params.cta,
      won: params.won,
      winReason: params.winReason,
      hasBots: params.hasBots,
      at: Date.now(),
    });
  }

  public logMatchEnd(params: {
    mode: string;
    players: number;
    turns: number;
    won: boolean;
  }): void {
    this.pushEvent({
      kind: 'match_end',
      mode: params.mode,
      players: params.players,
      turns: params.turns,
      won: params.won,
      at: Date.now(),
    });
  }

  public getEventCount(): number {
    return this.loadEvents().length;
  }

  public exportJson(): string {
    const events = this.loadEvents();
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        count: events.length,
        events,
      },
      null,
      2
    );
  }

  public getSummary(): TelemetrySummary {
    const events = this.loadEvents();
    const turnEvents = events.filter((e): e is TelemetryTurnActionEvent => e.kind === 'turn_action');
    const matchEvents = events.filter((e): e is TelemetryMatchEvent => e.kind === 'match_end');

    let drawCount = 0;
    let totalTimeMs = 0;
    const penUsage: Partial<Record<PenId, number>> = {};
    const wastedPenCounts: Partial<Record<PenId, number>> = {};

    for (const ev of turnEvents) {
      totalTimeMs += ev.selectionTimeMs;
      if (ev.actionType === 'draw') {
        drawCount += 1;
        if (ev.penId) {
          penUsage[ev.penId] = (penUsage[ev.penId] ?? 0) + 1;
          if (ev.wasted) {
            wastedPenCounts[ev.penId] = (wastedPenCounts[ev.penId] ?? 0) + 1;
          }
        }
      }
    }

    return {
      totalTurns: turnEvents.length,
      totalMatches: matchEvents.length,
      drawRate: turnEvents.length > 0 ? drawCount / turnEvents.length : 0,
      avgSelectionTimeMs:
        turnEvents.length > 0 ? Math.round(totalTimeMs / turnEvents.length) : 0,
      penUsage,
      wastedPenCounts,
    };
  }

  public clear(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(TELEMETRY_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
}

export const telemetryService = new TelemetryService();
