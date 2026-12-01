import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '../components/layout/ThemeContext';
import { roomService, type BotDifficulty, type RoomData, type RoomSeat } from '../services/roomService';
import { isFirebaseConfigured } from '../services/firebase';
import { telemetryService } from '../services/telemetryService';
import { PENS, type PenId } from '../config/pens';
import { CloseIconButton, PenIcon, PenEffectMiniGrid } from '../components/common/PenVisuals';
import { soundEngine } from '../audio/soundEngine';

export interface LobbyPageProps {
  room: RoomData;
  onLeaveRoom: () => void;
  onGoToDeck: () => void;
  onCancel?: () => void;
}

const SEAT_COLORS = ['var(--p0-color)', 'var(--p1-color)', 'var(--p2-color)', 'var(--p3-color)'];
const SEAT_SOFTS = ['var(--p0-soft)', 'var(--p1-soft)', 'var(--p2-soft)', 'var(--p3-soft)'];

const SeatShapeIcon: React.FC<{ seatIndex: number; color: string }> = ({ seatIndex, color }) => {
  const shape = seatIndex % 4;
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill={color} stroke="var(--line)" strokeWidth="2.2" strokeLinejoin="round">
      {shape === 0 && <circle cx="12" cy="12" r="8" />}
      {shape === 1 && <rect x="4" y="4" width="16" height="16" rx="3" />}
      {shape === 2 && <polygon points="12,3 21,20 3,20" />}
      {shape === 3 && (
        <polygon points="12,2.5 14.9,8.5 21.5,9.4 16.7,14 17.9,20.5 12,17.4 6.1,20.5 7.3,14 2.5,9.4 9.1,8.5" />
      )}
    </svg>
  );
};

export const LobbyPage: React.FC<LobbyPageProps> = ({ room, onLeaveRoom, onGoToDeck, onCancel }) => {
  const { dict, profile, language } = useTheme();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [countdownSec, setCountdownSec] = useState<number | null>(null);
  const [previewPenId, setPreviewPenId] = useState<PenId | null>(null);
  const [seatBusyIdx, setSeatBusyIdx] = useState<number | null>(null);
  const [authUid, setAuthUid] = useState<string | null>(null);
  const lobbyOpenedAtRef = useRef<number>(Date.now());
  const botsAddedRef = useRef<number>(0);
  const loggedEntryRoomRef = useRef<string | null>(null);
  const loggedOutcomeRoomRef = useRef<string | null>(null);

  useEffect(() => {
    return roomService.subscribeAuthUid(setAuthUid);
  }, []);

  const useOnlineId = isFirebaseConfigured && !room.isOfflineFallback;
  const localPlayerId = useOnlineId
    ? (authUid ?? roomService.getActivePlayerId(profile.deviceId, true))
    : profile.deviceId;
  const isHost = room.hostId === localPlayerId;
  const activeSeats = room.seats.filter((s): s is RoomSeat => s !== null);
  const hasBot = activeSeats.some((s) => s.isBot);
  const botDifficulty: BotDifficulty = room.botDifficulty ?? 'hard';
  const allReady =
    activeSeats.length >= 2 && activeSeats.every((s) => s.ready || s.isHost || s.isBot);
  const mySeat = activeSeats.find((s) => !s.isBot && s.playerId === localPlayerId) ?? null;

  useEffect(() => {
    if (loggedEntryRoomRef.current === room.code) return;
    loggedEntryRoomRef.current = room.code;
    lobbyOpenedAtRef.current = Date.now();
    botsAddedRef.current = activeSeats.filter((s) => s.isBot).length;
    loggedOutcomeRoomRef.current = null;
    telemetryService.logLobbyLifecycle({
      role: isHost ? 'host' : 'guest',
      roomCode: room.code,
      maxPlayers: room.maxPlayers,
      botsAdded: botsAddedRef.current,
      playerCount: activeSeats.length,
      waitDurationMs: 0,
      outcome: isHost ? 'created' : 'joined',
    });
  }, [room.code, isHost, room.maxPlayers, activeSeats]);

  useEffect(() => {
    if (room.status === 'playing' && loggedOutcomeRoomRef.current !== room.code) {
      loggedOutcomeRoomRef.current = room.code;
      const botCount = Math.max(botsAddedRef.current, activeSeats.filter((s) => s.isBot).length);
      telemetryService.logLobbyLifecycle({
        role: isHost ? 'host' : 'guest',
        roomCode: room.code,
        maxPlayers: room.maxPlayers,
        botsAdded: botCount,
        playerCount: activeSeats.length,
        waitDurationMs: Math.max(0, Date.now() - lobbyOpenedAtRef.current),
        outcome: 'started',
      });
    }
  }, [room.status, room.code, room.maxPlayers, isHost, activeSeats]);

  useEffect(() => {
    if (!mySeat || room.status !== 'waiting') return;
    const sameDeck =
      mySeat.deck.length === profile.deck.length &&
      mySeat.deck.every((id, idx) => id === profile.deck[idx]);
    if (!sameDeck) {
      void roomService.updateSeatDeck(room.code, localPlayerId, profile.deck);
    }
  }, [mySeat, profile.deck, localPlayerId, room.code, room.status]);

  useEffect(() => {
    if (room.status !== 'countdown' || !room.countdownEndsAt) {
      setCountdownSec(null);
      return;
    }
    const update = () => {
      const remaining = Math.max(0, Math.ceil((room.countdownEndsAt! - Date.now()) / 1000));
      setCountdownSec(remaining);
    };
    update();
    const id = setInterval(update, 200);
    return () => clearInterval(id);
  }, [room.status, room.countdownEndsAt]);

  const handleCopyCode = async () => {
    soundEngine.play('click');
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyInvite = async () => {
    soundEngine.play('click');
    const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSetSeatCount = async (count: 2 | 3 | 4) => {
    soundEngine.play('click');
    await roomService.setSeatCount(room.code, count);
  };

  const handleAddBotAt = async (seatIdx: number) => {
    if (seatBusyIdx !== null) return;
    soundEngine.play('click');
    setSeatBusyIdx(seatIdx);
    try {
      await roomService.addBot(room.code);
      botsAddedRef.current += 1;
    } finally {
      setSeatBusyIdx(null);
    }
  };

  const handleRemoveBotAt = async (seatIdx: number) => {
    if (seatBusyIdx !== null) return;
    soundEngine.play('click');
    setSeatBusyIdx(seatIdx);
    try {
      await roomService.removeBot(room.code, seatIdx);
    } finally {
      setSeatBusyIdx(null);
    }
  };

  const handleSetBotDifficulty = async (diff: BotDifficulty) => {
    soundEngine.play('click');
    await roomService.setBotDifficulty(room.code, diff);
  };

  const handleToggleReady = async () => {
    soundEngine.play('click');
    await roomService.toggleReady(room.code, localPlayerId);
  };

  const handleStartMatch = async () => {
    soundEngine.play('click');
    soundEngine.vibrate(12);
    if (loggedOutcomeRoomRef.current !== room.code) {
      loggedOutcomeRoomRef.current = room.code;
      const botCount = Math.max(botsAddedRef.current, activeSeats.filter((s) => s.isBot).length);
      telemetryService.logLobbyLifecycle({
        role: isHost ? 'host' : 'guest',
        roomCode: room.code,
        maxPlayers: room.maxPlayers,
        botsAdded: botCount,
        playerCount: activeSeats.length,
        waitDurationMs: Math.max(0, Date.now() - lobbyOpenedAtRef.current),
        outcome: 'started',
      });
    }
    await roomService.startMatch(room.code, false);
  };

  const handleLeave = async () => {
    soundEngine.play('click');
    if (loggedOutcomeRoomRef.current !== room.code) {
      loggedOutcomeRoomRef.current = room.code;
      const botCount = Math.max(botsAddedRef.current, activeSeats.filter((s) => s.isBot).length);
      telemetryService.logLobbyLifecycle({
        role: isHost ? 'host' : 'guest',
        roomCode: room.code,
        maxPlayers: room.maxPlayers,
        botsAdded: botCount,
        playerCount: activeSeats.length,
        waitDurationMs: Math.max(0, Date.now() - lobbyOpenedAtRef.current),
        outcome: 'abandoned',
      });
    }
    await roomService.leaveRoom(room.code, localPlayerId);
    onLeaveRoom();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
      {/* Room Header with prominent 5-char Room Code + Copy buttons */}
      <section className="cozy-card">
        <div className="cozy-card-band" style={{ flexWrap: 'wrap', padding: '10px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
            <h1 className="text-title">{dict.lobby.title}</h1>
            <span
              className="cozy-badge cozy-badge--honey text-mono"
              style={{ fontSize: 16, fontWeight: 900, letterSpacing: '0.14em', padding: '4px 14px' }}
            >
              {dict.lobby.roomCode}: {room.code}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="cozy-btn cozy-btn--sm cozy-btn--secondary"
              onClick={handleCopyCode}
              style={{ minHeight: 44 }}
            >
              {copiedCode
                ? dict.app.copied
                : language === 'vi'
                  ? 'Sao chép mã'
                  : 'Copy Code'}
            </button>
            <button
              type="button"
              className="cozy-btn cozy-btn--sm cozy-btn--soft"
              onClick={handleCopyInvite}
              style={{ minHeight: 44 }}
            >
              {copiedInvite
                ? dict.app.copied
                : language === 'vi'
                  ? 'Sao chép link mời'
                  : 'Copy Invite Link'}
            </button>
            {onCancel && (
              <CloseIconButton
                onClick={() => {
                  soundEngine.play('click');
                  if (loggedOutcomeRoomRef.current !== room.code) {
                    loggedOutcomeRoomRef.current = room.code;
                    const botCount = Math.max(botsAddedRef.current, activeSeats.filter((s) => s.isBot).length);
                    telemetryService.logLobbyLifecycle({
                      role: isHost ? 'host' : 'guest',
                      roomCode: room.code,
                      maxPlayers: room.maxPlayers,
                      botsAdded: botCount,
                      playerCount: activeSeats.length,
                      waitDurationMs: Math.max(0, Date.now() - lobbyOpenedAtRef.current),
                      outcome: 'abandoned',
                    });
                  }
                  onCancel();
                }}
                label={dict.app.close}
              />
            )}
            <button
              type="button"
              className="cozy-btn cozy-btn--sm cozy-btn--danger"
              onClick={handleLeave}
              style={{ minHeight: 44 }}
            >
              {dict.lobby.leaveBtn}
            </button>
          </div>
        </div>

        {room.status === 'countdown' && countdownSec !== null && (
          <div
            style={{
              padding: 'var(--sp-3) var(--sp-4)',
              backgroundColor: 'var(--active)',
              borderBottom: '2px solid var(--line)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 'var(--sp-3)',
            }}
          >
            <strong className="text-title">{dict.lobby.countdownTitle}</strong>
            <span className="cozy-badge cozy-badge--honey text-hud-number">{countdownSec}s</span>
          </div>
        )}

        <div className="cozy-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', padding: '12px 14px' }}>
          {/* Seat Controls & Count */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--sp-2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
              <h2 className="text-ui" style={{ margin: 0, color: 'var(--ink-2)' }}>
                {dict.lobby.seatsTitle} ({activeSeats.length}/{room.maxPlayers})
              </h2>
              {isHost && room.status === 'waiting' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className="text-caption">{dict.lobby.seatCountLabel}:</span>
                  {([2, 3, 4] as const).map((count) => {
                    const active = room.maxPlayers === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        className={`cozy-btn cozy-btn--sm ${active ? 'cozy-btn--primary' : 'cozy-btn--secondary'}`}
                        onClick={() => handleSetSeatCount(count)}
                        style={{ minWidth: 44, minHeight: 44 }}
                      >
                        {count}P
                      </button>
                    );
                  })}

                  {(hasBot || activeSeats.length < room.maxPlayers) && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 6, flexWrap: 'wrap' }}>
                      <span className="text-caption">{dict.home.botDifficultyLabel}:</span>
                      {(
                        [
                          { id: 'easy', label: dict.home.diffEasy },
                          { id: 'normal', label: dict.home.diffNormal },
                          { id: 'hard', label: dict.home.diffHard },
                        ] as const
                      ).map((d) => {
                        const active = botDifficulty === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            className={`cozy-btn cozy-btn--sm ${active ? 'cozy-btn--primary' : 'cozy-btn--secondary'}`}
                            onClick={() => handleSetBotDifficulty(d.id)}
                            style={{ minHeight: 44 }}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Seats Grid (Players + Optional Bot Fill for Empty Slots) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 'var(--sp-3)',
            }}
          >
            {room.seats.map((seat, idx) => {
              const color = SEAT_COLORS[idx % SEAT_COLORS.length];
              const soft = SEAT_SOFTS[idx % SEAT_SOFTS.length];

              if (!seat) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="cozy-card"
                    style={{
                      padding: 'var(--sp-3)',
                      borderStyle: 'dashed',
                      borderColor: 'var(--line-soft)',
                      backgroundColor: 'var(--band)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      minHeight: 96,
                    }}
                  >
                    <span className="text-caption" style={{ textAlign: 'center', color: 'var(--ink-2)' }}>
                      {language === 'vi'
                        ? 'Đang chờ người chơi tham gia...'
                        : 'Waiting for player to join...'}
                    </span>
                    {isHost && room.status === 'waiting' && (
                      <button
                        type="button"
                        className="cozy-btn cozy-btn--sm cozy-btn--secondary"
                        disabled={seatBusyIdx !== null}
                        onClick={() => handleAddBotAt(idx)}
                        style={{ minHeight: 44 }}
                      >
                        {language === 'vi' ? '+ Thêm Bot vào chỗ trống' : '+ Add Bot to Empty Slot'}
                      </button>
                    )}
                  </div>
                );
              }

              const displaySeatName =
                language === 'en'
                  ? seat.displayName
                  : seat.displayName.replace(/^Player (\d+)$/i, 'Người chơi $1');

              return (
                <div
                  key={seat.playerId}
                  className="cozy-card"
                  style={{
                    padding: 'var(--sp-3)',
                    backgroundColor: seat.ready || seat.isHost || seat.isBot ? 'var(--active)' : 'var(--card)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--sp-2)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-2)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', minWidth: 0 }}>
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 'var(--radius-tile)',
                          backgroundColor: soft,
                          border: '2px solid var(--line)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <SeatShapeIcon seatIndex={idx} color={color} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="text-ui" style={{ fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {displaySeatName}
                        </div>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
                          {seat.isHost && (
                            <span className="cozy-badge cozy-badge--honey" style={{ fontSize: 11 }}>
                              {dict.lobby.hostTag}
                            </span>
                          )}
                          {seat.isBot && (
                            <span className="cozy-badge cozy-badge--sky" style={{ fontSize: 11 }}>
                              {dict.lobby.botTag} ({botDifficulty === 'easy' ? dict.home.diffEasy : botDifficulty === 'normal' ? dict.home.diffNormal : dict.home.diffHard})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span className={`cozy-badge ${seat.ready || seat.isHost || seat.isBot ? 'cozy-badge--matcha' : 'cozy-badge--common'}`}>
                      {seat.ready || seat.isHost || seat.isBot ? dict.lobby.readyTag : dict.lobby.waitingTag}
                    </span>
                  </div>

                  {seat.isBot && isHost && room.status === 'waiting' && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="cozy-btn cozy-btn--sm cozy-btn--danger"
                        disabled={seatBusyIdx !== null}
                        onClick={() => handleRemoveBotAt(idx)}
                        style={{ minHeight: 44 }}
                      >
                        {language === 'vi' ? 'Xóa Bot' : 'Remove Bot'}
                      </button>
                    </div>
                  )}

                  {!seat.isHost && !seat.isBot && room.status === 'waiting' && seat.playerId === localPlayerId && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className={`cozy-btn cozy-btn--sm ${seat.ready ? 'cozy-btn--secondary' : 'cozy-btn--matcha'}`}
                        onClick={handleToggleReady}
                        style={{ minHeight: '44px' }}
                      >
                        {seat.ready ? dict.lobby.unready : dict.lobby.ready}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Dedicated Match Start / Ready Action Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 'var(--sp-3)',
              paddingTop: 'var(--sp-3)',
              borderTop: '2px dashed var(--line-soft)',
            }}
          >
            <span className="text-ui" style={{ fontWeight: 700, color: 'var(--ink-2)' }}>
              {activeSeats.length < 2
                ? language === 'vi'
                  ? 'Cần ít nhất 2 người chơi hoặc thêm Bot để bắt đầu'
                  : 'Need at least 2 players or add a Bot to start'
                : !allReady
                  ? dict.lobby.waitingReady
                  : `${activeSeats.length}/${room.maxPlayers} ${dict.lobby.readyTag}`}
            </span>

            {isHost ? (
              <button
                type="button"
                className="cozy-btn cozy-btn--lg cozy-btn--primary"
                disabled={!allReady || room.status !== 'waiting'}
                onClick={handleStartMatch}
                style={{ minHeight: '48px' }}
              >
                {dict.lobby.startBtn}
              </button>
            ) : (
              <button
                type="button"
                className={`cozy-btn cozy-btn--lg ${mySeat?.ready ? 'cozy-btn--secondary' : 'cozy-btn--matcha'}`}
                disabled={room.status !== 'waiting'}
                onClick={handleToggleReady}
                style={{ minHeight: '48px' }}
              >
                {mySeat?.ready ? dict.lobby.unready : dict.lobby.ready}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Active Deck Preview */}
      <section className="cozy-card">
        <div className="cozy-card-band" style={{ flexWrap: 'wrap', padding: '8px 14px' }}>
          <div>
            <span className="text-ui" style={{ fontWeight: 800 }}>
              {dict.lobby.selectedDeck} ({profile.deck.length}/12)
            </span>
            <span className="text-caption" style={{ marginLeft: 8 }}>
              {dict.match.clickPenHint}
            </span>
          </div>
          <button type="button" className="cozy-btn cozy-btn--sm cozy-btn--secondary" onClick={onGoToDeck} style={{ minHeight: '44px' }}>
            {dict.nav.deck}
          </button>
        </div>

        <div className="cozy-card-body" style={{ padding: '10px 14px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {profile.deck.map((penId) => {
              const rarity = PENS[penId].rarity;
              return (
                <button
                  key={penId}
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    setPreviewPenId(penId);
                  }}
                  className={`cozy-badge cozy-badge--${rarity}`}
                  style={{ cursor: 'pointer', padding: '3px 9px' }}
                >
                  <PenIcon penId={penId} size={14} />
                  <span>{dict.pens[penId].name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pen Detail Preview Modal */}
      {previewPenId && (
        <div
          className="cozy-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={dict.pens[previewPenId].name}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              soundEngine.play('click');
              setPreviewPenId(null);
            }
          }}
        >
          <div className="cozy-modal" style={{ maxWidth: 400 }}>
            <div className="cozy-card-band">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <PenIcon penId={previewPenId} size={22} />
                <h3 className="text-title">{dict.pens[previewPenId].name}</h3>
              </div>
              <button
                type="button"
                className="cozy-btn cozy-btn--sm cozy-btn--secondary"
                onClick={() => {
                  soundEngine.play('click');
                  setPreviewPenId(null);
                }}
              >
                {dict.app.close}
              </button>
            </div>
            <div className="cozy-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className={`cozy-badge cozy-badge--${PENS[previewPenId].rarity}`}>
                    {dict.rarities[PENS[previewPenId].rarity]}
                  </span>
                  <span className="cozy-tag-info">{dict.pens[previewPenId].rangeLabel}</span>
                  <span className="cozy-tag-info">{dict.pens[previewPenId].durationLabel}</span>
                </div>
                <PenEffectMiniGrid penId={previewPenId} size={46} />
              </div>
              <p className="text-body" style={{ margin: 0 }}>
                {dict.pens[previewPenId].effect}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
