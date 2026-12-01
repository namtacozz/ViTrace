import React, { useState } from 'react';
import { useTheme } from '../components/layout/ThemeContext';
import { formatInk } from '../config/i18n';
import { roomService, type RoomData } from '../services/roomService';
import { isFirebaseConfigured } from '../services/firebase';
import { ALL_PEN_IDS } from '../config/pens';
import { ECONOMY_CONFIG } from '../config/economy';
import { soundEngine } from '../audio/soundEngine';

export interface HomePageProps {
  onEnterLobby: (room: RoomData) => void;
  onStartQuickMatch?: (room: RoomData) => void;
  onOpenGuide: () => void;
  onOpenRoll: () => void;
  onOpenDeck: () => void;
}

const GachaTileIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z" />
    <path d="M18.5 16.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8.8-1.9z" />
  </svg>
);

const DeckTileIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <line x1="9" y1="4" x2="9" y2="20" />
    <line x1="13" y1="9" x2="17" y2="9" />
    <line x1="13" y1="13" x2="17" y2="13" />
  </svg>
);

const GuideTileIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.8c0 1.6-2.4 2-2.4 3.4" />
    <circle cx="12" cy="17" r="0.8" fill="currentColor" />
  </svg>
);

const BoardPreview9x9: React.FC = () => {
  const size = 9;
  const cell = 28;
  const gap = 3;
  const pad = 8;
  const total = pad * 2 + size * cell + (size - 1) * gap;

  const sampleEdges: Array<{ x: number; y: number; o: 'h' | 'v'; color: string }> = [
    { x: 2, y: 2, o: 'h', color: 'var(--p0-color)' },
    { x: 6, y: 1, o: 'h', color: 'var(--p2-color)' },
    { x: 6, y: 5, o: 'v', color: 'var(--p1-color)' },
  ];

  return (
    <svg
      className="home-board-preview"
      width={total}
      height={total}
      viewBox={`0 0 ${total} ${total}`}
      role="img"
      aria-label="9x9 board preview"
      style={{
        borderRadius: 'var(--radius-tile)',
        border: '1.5px solid var(--line-soft)',
        backgroundColor: 'var(--band)',
        display: 'block',
      }}
    >
      {Array.from({ length: size }, (_, y) =>
        Array.from({ length: size }, (__, x) => {
          const px = pad + x * (cell + gap);
          const py = pad + y * (cell + gap);
          const key = `${x},${y}`;
          const isCenter = x === 4 && y === 4;
          const isCorner0 = x === 0 && y === 0;
          const isCorner1 = x === 8 && y === 8;
          const isCorner2 = x === 8 && y === 0;
          const isCorner3 = x === 0 && y === 8;

          let fill = 'var(--card)';
          if (isCenter) fill = 'var(--honey)';
          else if (isCorner0) fill = 'var(--p0-color)';
          else if (isCorner1) fill = 'var(--p1-color)';
          else if (isCorner2) fill = 'var(--p2-color)';
          else if (isCorner3) fill = 'var(--p3-color)';

          return (
            <rect
              key={key}
              x={px}
              y={py}
              width={cell}
              height={cell}
              rx={isCenter ? 6 : 4}
              fill={fill}
              stroke={isCenter ? 'var(--line)' : 'var(--line-soft)'}
              strokeWidth={isCenter ? 2 : 0.9}
            />
          );
        })
      )}

      {sampleEdges.map((e, idx) => {
        const px = pad + e.x * (cell + gap);
        const py = pad + e.y * (cell + gap);
        if (e.o === 'h') {
          return (
            <rect
              key={`edge-${idx}`}
              x={px - 1}
              y={py + cell - 1}
              width={cell + 2}
              height={gap + 2}
              rx={2}
              fill={e.color}
            />
          );
        }
        return (
          <rect
            key={`edge-${idx}`}
            x={px + cell - 1}
            y={py - 1}
            width={gap + 2}
            height={cell + 2}
            rx={2}
            fill={e.color}
          />
        );
      })}
    </svg>
  );
};

export const HomePage: React.FC<HomePageProps> = ({
  onEnterLobby,
  onOpenGuide,
  onOpenRoll,
  onOpenDeck,
}) => {
  const { dict, profile, language, updatePreferences } = useTheme();
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(
    profile.lastPlayConfig?.playerCount ?? 2
  );
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const dailyCap = 12;
  const usedDaily = Math.min(dailyCap, profile.dailyMatchesCount);
  const dailyRatio = Math.max(0, Math.min(1, usedDaily / dailyCap));
  const rollCost = ECONOMY_CONFIG.roll.cost;
  const rollableCount = Math.floor(profile.ink / rollCost);
  const needInk = Math.max(0, rollCost - profile.ink);
  const hasEnoughInk = rollableCount > 0;

  const handleSelectCount = (count: 2 | 3 | 4) => {
    soundEngine.play('click');
    setPlayerCount(count);
    updatePreferences({
      lastPlayConfig: {
        ...(profile.lastPlayConfig ?? { mode: 'pass_and_play', playerCount: 2, difficulty: 'normal' }),
        playerCount: count,
      },
    });
  };

  const handleCreatePvpRoom = async () => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    soundEngine.play('click');
    soundEngine.vibrate(15);
    try {
      const room = await roomService.createRoom({
        mode: 'online',
        maxPlayers: playerCount,
        hostProfile: profile,
        language,
      });
      onEnterLobby(room);
    } catch {
      soundEngine.play('error');
      setActionError(dict.errors.networkError);
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cleaned = roomCodeInput.trim().toUpperCase();
    if (cleaned.length !== 5) {
      soundEngine.play('error');
      setActionError(dict.errors.invalidRoomCode);
      return;
    }
    setBusy(true);
    setActionError(null);
    soundEngine.play('click');
    try {
      const res = await roomService.joinRoom(cleaned, profile);
      if (res.ok && res.room) {
        onEnterLobby(res.room);
      } else {
        soundEngine.play('error');
        if (res.error === 'not_found') {
          setActionError(dict.errors.roomNotFound);
        } else if (res.error === 'room_full') {
          setActionError(dict.errors.roomFull);
        } else {
          setActionError(dict.errors.invalidRoomCode);
        }
      }
    } catch {
      soundEngine.play('error');
      setActionError(dict.errors.networkError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="home-hub-grid" style={{ paddingTop: 'var(--sp-2)', paddingBottom: 'var(--sp-2)' }}>
      {/* LEFT COLUMN: 9x9 Board Preview */}
      <section className="cozy-card home-hub-left" style={{ padding: 'var(--sp-4)' }}>
        <BoardPreview9x9 />
        <span className="text-caption" style={{ textAlign: 'center', color: 'var(--ink-2)' }}>
          {dict.home.boardPreviewCaption}
        </span>
      </section>

      {/* RIGHT COLUMN: Pure PvP Hero Card + 3 Action Tiles + Today Bar */}
      <div className="home-hub-right">
        {/* 1. Hero Card (Pure PvP) */}
        <section className="cozy-card">
          <div className="cozy-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h1 className="text-display" style={{ margin: 0 }}>
                  {dict.home.heroTitle.replace('{count}', String(ALL_PEN_IDS.length))}
                </h1>
                <span className="cozy-badge cozy-badge--matcha" style={{ fontSize: 12 }}>
                  {language === 'vi' ? 'PvP Trực tuyến' : 'Online PvP'}
                </span>
              </div>
              <p className="text-body" style={{ margin: 0, color: 'var(--ink-2)' }}>
                {language === 'vi'
                  ? 'Tạo phòng đấu cùng bạn bè từ 2 đến 4 người hoặc nhập mã phòng 5 ký tự để tham gia ngay.'
                  : 'Create a 2 to 4 player PvP room with friends or enter a 5-character room code to join right away.'}
              </p>
            </div>

            {/* (a) Create PvP Room: 2P / 3P / 4P selector + Create button */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--sp-2)',
                padding: 'var(--sp-3)',
                borderRadius: 'var(--radius-tile)',
                backgroundColor: 'var(--band)',
                border: '1.5px solid var(--line-soft)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 'var(--sp-2)',
                  flexWrap: 'wrap',
                }}
              >
                <span className="cozy-label">
                  {language === 'vi' ? 'Số người chơi' : 'Players'}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {([2, 3, 4] as const).map((count) => {
                    const active = playerCount === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        aria-pressed={active}
                        className={`cozy-btn cozy-btn--sm ${active ? 'cozy-btn--primary' : 'cozy-btn--secondary'}`}
                        onClick={() => handleSelectCount(count)}
                        style={{ minWidth: 52, minHeight: 44, fontWeight: 800 }}
                      >
                        {count}P
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                className="cozy-btn cozy-btn--lg cozy-btn--primary"
                disabled={busy}
                onClick={handleCreatePvpRoom}
                style={{
                  width: '100%',
                  minHeight: 54,
                  fontSize: 17,
                  fontWeight: 900,
                }}
              >
                {busy
                  ? language === 'vi'
                    ? 'Đang tạo phòng...'
                    : 'Creating room...'
                  : language === 'vi'
                    ? `Tạo phòng PvP (${playerCount}P)`
                    : `Create PvP Room (${playerCount}P)`}
              </button>
            </div>

            {/* (b) Direct 5-char room code input + Join Room button */}
            <form
              onSubmit={handleJoinRoom}
              style={{
                display: 'flex',
                alignItems: 'stretch',
                gap: 'var(--sp-2)',
                flexWrap: 'wrap',
              }}
            >
              <label htmlFor="home-room-code" className="cozy-label" style={{ width: '100%', marginBottom: -2 }}>
                {language === 'vi' ? 'Đã có mã phòng?' : 'Have a room code?'}
              </label>
              <input
                id="home-room-code"
                className="cozy-input text-mono"
                value={roomCodeInput}
                maxLength={5}
                placeholder={language === 'vi' ? 'Nhập mã 5 ký tự (VD: A7K2P)' : 'Enter 5-char code (e.g. A7K2P)'}
                style={{
                  flex: '1 1 180px',
                  minHeight: 48,
                  textTransform: 'uppercase',
                  letterSpacing: '0.14em',
                  fontWeight: 800,
                  fontSize: 15,
                }}
                onChange={(e) => {
                  setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                  if (actionError) setActionError(null);
                }}
              />
              <button
                type="submit"
                className="cozy-btn cozy-btn--lg cozy-btn--matcha"
                disabled={busy || roomCodeInput.trim().length !== 5}
                style={{ minHeight: 48, padding: '0 22px', fontWeight: 800, whiteSpace: 'nowrap' }}
              >
                {language === 'vi' ? 'Vào phòng' : 'Join Room'}
              </button>
            </form>

            {actionError && <span className="cozy-error-text">{actionError}</span>}

            {!isFirebaseConfigured && (
              <span className="text-caption" style={{ color: 'var(--ink-2)' }}>
                {language === 'vi'
                  ? 'Lưu ý: Chưa phát hiện cấu hình Firebase (.env). Xem docs/FIREBASE_SETUP.md để chơi trực tuyến nhiều thiết bị.'
                  : 'Note: Firebase (.env) is not configured yet. See docs/FIREBASE_SETUP.md for cross-device online play.'}
              </span>
            )}
          </div>
        </section>

        {/* 2. 3-Tile Action Row: Gacha | Hộp Bút | Hướng dẫn */}
        <div className="home-tiles-row">
          <button
            type="button"
            className="home-tile home-tile--gacha"
            onClick={() => {
              soundEngine.play('click');
              onOpenRoll();
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  backgroundColor: 'var(--honey)',
                  border: '2px solid var(--line)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--on-accent)',
                  flexShrink: 0,
                }}
              >
                <GachaTileIcon />
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <strong className="text-ui" style={{ fontWeight: 900, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {dict.nav.roll}
                  {hasEnoughInk && (
                    <span
                      aria-hidden="true"
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 999,
                        backgroundColor: 'var(--matcha)',
                        border: '1.5px solid var(--line)',
                      }}
                    />
                  )}
                </strong>
                <span className="text-caption tabular-nums" style={{ color: 'var(--ink-2)' }}>
                  {hasEnoughInk
                    ? dict.home.gachaCanRollCount.replace('{count}', formatInk(rollableCount, language))
                    : dict.home.gachaNeedInk.replace('{need}', formatInk(needInk, language))}
                </span>
              </div>
            </div>
          </button>

          <button
            type="button"
            className="home-tile"
            onClick={() => {
              soundEngine.play('click');
              onOpenDeck();
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  backgroundColor: 'var(--sky-soft)',
                  border: '2px solid var(--line)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--ink)',
                  flexShrink: 0,
                }}
              >
                <DeckTileIcon />
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <strong className="text-ui" style={{ fontWeight: 900 }}>
                  {dict.nav.deck}
                </strong>
                <span className="text-caption tabular-nums" style={{ color: 'var(--ink-2)' }}>
                  {dict.home.ownedPensCount
                    .replace('{owned}', String(profile.collection.length))
                    .replace('{total}', String(ALL_PEN_IDS.length))}
                </span>
              </div>
            </div>
          </button>

          <button
            type="button"
            className="home-tile"
            onClick={() => {
              soundEngine.play('click');
              onOpenGuide();
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  backgroundColor: 'var(--matcha-soft)',
                  border: '2px solid var(--line)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--ink)',
                  flexShrink: 0,
                }}
              >
                <GuideTileIcon />
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <strong className="text-ui" style={{ fontWeight: 900 }}>
                  {dict.home.interactiveGuide}
                </strong>
                <span className="text-caption" style={{ color: 'var(--ink-2)' }}>
                  {dict.home.guideDuration}
                </span>
              </div>
            </div>
          </button>
        </div>

        {/* 3. Single-line Hôm nay Bar */}
        <section className="home-today-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
            <strong className="text-ui" style={{ fontWeight: 900 }}>
              {dict.home.todaySummary}
            </strong>
            <div
              aria-hidden="true"
              style={{
                width: 84,
                height: 10,
                borderRadius: 999,
                border: '1.5px solid var(--line)',
                backgroundColor: 'var(--band)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${dailyRatio * 100}%`,
                  height: '100%',
                  backgroundColor: 'var(--honey)',
                }}
              />
            </div>
            <span className="text-caption tabular-nums" style={{ color: 'var(--ink-2)' }}>
              {dict.home.dailyRemainingShort
                .replace('{used}', String(usedDaily))
                .replace('{cap}', String(dailyCap))}
            </span>
          </div>

          {profile.recentMatches.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {profile.recentMatches.slice(0, 2).map((m) => {
                const badgeClass = m.forfeited
                  ? 'cozy-badge--coral'
                  : m.won
                    ? 'cozy-badge--matcha'
                    : 'cozy-badge--common';
                const statusLabel = m.forfeited
                  ? dict.match.matchForfeited
                  : m.won
                    ? dict.match.resultVictory
                    : dict.match.matchLost;
                return (
                  <span
                    key={m.id}
                    className={`cozy-badge ${badgeClass} tabular-nums`}
                    style={{ fontSize: 12, padding: '4px 10px' }}
                  >
                    {statusLabel} · {m.players}P · {m.turns} {language === 'vi' ? 'lượt' : 'turns'} · +{formatInk(m.inkEarned, language)}
                  </span>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
