import React, { useMemo, useRef, useState } from 'react';
import type { PenId } from '../../config/pens';
import type { Coord, EdgeCoord, PlayerId } from '../../engine/types';
import { soundEngine } from '../../audio/soundEngine';
import { PlayerShapeBadge, formatChessCoord, formatChessEdge, getSeatColor } from '../board/GameBoard';
import { PenIcon } from '../common/PenVisuals';
import { useTheme } from '../layout/ThemeContext';

export interface ChatMessageItem {
  id: string;
  senderId?: PlayerId;
  senderName: string;
  seatIndex?: number;
  text: string;
  timestamp: number;
}

export interface MatchLogEntry {
  id: string;
  turn: number;
  playerId: PlayerId;
  playerName: string;
  seatIndex: number;
  text: string;
  penId?: PenId;
  coordLabel?: string;
  coords?: Coord[];
  edges?: EdgeCoord[];
}

export interface ChatLogPanelProps {
  logs: MatchLogEntry[];
  chatMessages: ChatMessageItem[];
  onSendChat?: (text: string) => void;
  onHoverLogCoords?: (
    overlay: { cells?: Coord[]; edges?: EdgeCoord[]; color?: string } | null
  ) => void;
  disabled?: boolean;
}

type PanelTab = 'log' | 'chat';

export const ChatLogPanel: React.FC<ChatLogPanelProps> = ({
  logs,
  chatMessages,
  onSendChat,
  onHoverLogCoords,
  disabled = false,
}) => {
  const { dict } = useTheme();
  const [activeTab, setActiveTab] = useState<PanelTab>('log');
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  const orderedLogs = useMemo(() => [...logs].reverse(), [logs]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !onSendChat || disabled) return;
    soundEngine.play('click');
    onSendChat(trimmed);
    setDraft('');
  };

  return (
    <div
      className="cozy-card cozy-surface-soft vitrace-chatlog-panel"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '10px',
        backgroundColor: 'var(--card)',
        border: 'var(--stroke-card) solid var(--line-soft)',
        flex: 1,
        height: '100%',
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      {/* Header & Tabs */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', width: '100%' }}>
          <button
            type="button"
            className={`cozy-btn ${activeTab === 'log' ? 'cozy-btn--primary' : 'cozy-btn--secondary'}`}
            style={{ minHeight: '44px', padding: '0 10px', fontSize: '13px', fontWeight: 800 }}
            onClick={() => {
              soundEngine.play('click');
              setActiveTab('log');
            }}
          >
            {dict.match.logTab} ({logs.length})
          </button>
          <button
            type="button"
            className={`cozy-btn ${activeTab === 'chat' ? 'cozy-btn--primary' : 'cozy-btn--secondary'}`}
            style={{ minHeight: '44px', padding: '0 10px', fontSize: '13px', fontWeight: 800 }}
            onClick={() => {
              soundEngine.play('click');
              setActiveTab('chat');
            }}
          >
            {dict.match.chatTab} ({chatMessages.length})
          </button>
        </div>
      </div>

      {/* Scrollable Feed */}
      <div
        ref={listRef}
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          paddingRight: '2px',
        }}
      >
        {activeTab === 'log' ? (
          orderedLogs.length === 0 ? (
            <div
              className="text-caption"
              style={{
                color: 'var(--ink-3)',
                textAlign: 'center',
                padding: '20px 8px',
              }}
            >
              {dict.match.logEmpty}
            </div>
          ) : (
            orderedLogs.map((entry) => {
              const seatColor = getSeatColor(entry.seatIndex);
              const hasCoords = Boolean(
                (entry.coords && entry.coords.length > 0) ||
                  (entry.edges && entry.edges.length > 0)
              );
              const coordText =
                entry.coordLabel ||
                (entry.coords && entry.coords.length > 0
                  ? entry.coords.map(formatChessCoord).join(', ')
                  : entry.edges && entry.edges.length > 0
                  ? entry.edges.map(formatChessEdge).join(', ')
                  : null);

              return (
                <div
                  key={entry.id}
                  style={{
                    padding: '6px 8px',
                    borderRadius: 'var(--radius-btn)',
                    backgroundColor: 'var(--band)',
                    borderLeft: `4px solid ${seatColor.main}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0 }}>
                      <PlayerShapeBadge seatIndex={entry.seatIndex} size={13} />
                      <span className="text-caption" style={{ fontWeight: 800, color: 'var(--ink)' }}>
                        {entry.playerName}
                      </span>
                      {entry.penId && <PenIcon penId={entry.penId} size={14} />}
                    </div>
                    <span className="text-caption tabular-nums" style={{ color: 'var(--ink-3)', fontSize: '11px' }}>
                      T{entry.turn}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '5px' }}>
                    <span className="text-caption" style={{ color: 'var(--ink-2)', lineHeight: 1.3 }}>
                      {entry.text}
                    </span>

                    {coordText && (
                      <span
                        tabIndex={hasCoords ? 0 : undefined}
                        title={hasCoords ? dict.match.hoverCoordHint : undefined}
                        onMouseEnter={() => {
                          if (hasCoords && onHoverLogCoords) {
                            onHoverLogCoords({
                              cells: entry.coords,
                              edges: entry.edges,
                              color: seatColor.soft,
                            });
                          }
                        }}
                        onMouseLeave={() => {
                          if (hasCoords && onHoverLogCoords) {
                            onHoverLogCoords(null);
                          }
                        }}
                        onFocus={() => {
                          if (hasCoords && onHoverLogCoords) {
                            onHoverLogCoords({
                              cells: entry.coords,
                              edges: entry.edges,
                              color: seatColor.soft,
                            });
                          }
                        }}
                        onBlur={() => {
                          if (hasCoords && onHoverLogCoords) {
                            onHoverLogCoords(null);
                          }
                        }}
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: '11px',
                          fontWeight: 800,
                          padding: '2px 6px',
                          borderRadius: '6px',
                          backgroundColor: 'var(--threshold)',
                          border: '1.5px solid var(--line-soft)',
                          color: 'var(--ink)',
                          cursor: hasCoords ? 'pointer' : 'default',
                        }}
                      >
                        {coordText}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )
        ) : chatMessages.length === 0 ? (
          <div
            className="text-caption"
            style={{
              color: 'var(--ink-3)',
              textAlign: 'center',
              padding: '20px 8px',
            }}
          >
            {dict.match.chatEmpty}
          </div>
        ) : (
          chatMessages.map((msg) => {
            const seatColor =
              typeof msg.seatIndex === 'number' ? getSeatColor(msg.seatIndex) : null;
            return (
              <div
                key={msg.id}
                style={{
                  padding: '6px 8px',
                  borderRadius: 'var(--radius-btn)',
                  backgroundColor: 'var(--band)',
                  borderLeft: seatColor ? `4px solid ${seatColor.main}` : '4px solid var(--line-soft)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  {typeof msg.seatIndex === 'number' && (
                    <PlayerShapeBadge seatIndex={msg.seatIndex} size={12} />
                  )}
                  <span className="text-caption" style={{ fontWeight: 800, color: 'var(--ink)' }}>
                    {msg.senderName}
                  </span>
                </div>
                <span className="text-caption" style={{ color: 'var(--ink-2)', wordBreak: 'break-word' }}>
                  {msg.text}
                </span>
              </div>
            );
          })
        )}
      </div>

      {/* Chat Input Form (Always available for quick chat) */}
      <form
        onSubmit={handleSubmit}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          paddingTop: '4px',
          borderTop: '1.5px solid var(--line-soft)',
        }}
      >
        <input
          type="text"
          value={draft}
          disabled={disabled || !onSendChat}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={dict.match.chatPlaceholder}
          maxLength={200}
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: '44px',
            padding: '0 10px',
            borderRadius: 'var(--radius-input)',
            border: 'var(--stroke-input) solid var(--line-soft)',
            backgroundColor: 'var(--input)',
            color: 'var(--ink)',
            fontFamily: 'var(--font-sans)',
            fontSize: '13px',
          }}
        />
        <button
          type="submit"
          className="cozy-btn cozy-btn--primary"
          disabled={disabled || !onSendChat || draft.trim().length === 0}
          style={{ minHeight: '44px', minWidth: '58px', padding: '0 12px', fontWeight: 800 }}
        >
          {dict.match.chatSend}
        </button>
      </form>
    </div>
  );
};
