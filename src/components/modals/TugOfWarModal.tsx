import React, { useEffect, useRef, useState } from 'react';
import type { PlayerState, TugOfWarChoice, TugOfWarState } from '../../engine/types';
import { useTheme } from '../layout/ThemeContext';
import { PlayerShapeBadge } from '../board/GameBoard';
import { soundEngine } from '../../audio/soundEngine';

export interface TugOfWarModalProps {
  tugOfWar: TugOfWarState;
  players: PlayerState[];
  localPlayerId: string;
  submittedChoice: TugOfWarChoice | null;
  tugChoices?: Record<string, TugOfWarChoice>;
  committedPlayerIds?: ReadonlySet<string>;
  onSubmitChoice: (choice: TugOfWarChoice) => void;
}

const CHOICE_ITEMS: Array<{
  id: TugOfWarChoice;
  renderIcon: (size?: number) => React.ReactNode;
}> = [
  {
    id: 'circle',
    renderIcon: (size = 28) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.8" strokeLinecap="round">
        <circle cx="12" cy="12" r="8" fill="var(--honey)" fillOpacity="0.35" />
      </svg>
    ),
  },
  {
    id: 'dot',
    renderIcon: (size = 28) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="var(--sky)" stroke="var(--ink)" strokeWidth="2.4">
        <circle cx="12" cy="12" r="6" />
      </svg>
    ),
  },
  {
    id: 'line',
    renderIcon: (size = 28) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--matcha)" strokeWidth="4.2" strokeLinecap="round">
        <line x1="5" y1="18" x2="19" y2="6" stroke="var(--ink)" strokeWidth="6.5" />
        <line x1="5" y1="18" x2="19" y2="6" />
      </svg>
    ),
  },
];

const TugCycleDiagram: React.FC<{
  circleLabel: string;
  dotLabel: string;
  lineLabel: string;
}> = ({ circleLabel, dotLabel, lineLabel }) => (
  <svg width="168" height="72" viewBox="0 0 168 72" fill="none" aria-hidden="true" style={{ display: 'block', margin: '0 auto' }}>
    {/* Circle -> Dot -> Line -> Circle */}
    <circle cx="24" cy="24" r="10" stroke="var(--ink)" strokeWidth="2.4" fill="var(--honey)" fillOpacity="0.35" />
    <text x="24" y="48" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink)">{circleLabel}</text>

    <path d="M39 24h24" stroke="var(--ink-2)" strokeWidth="2" strokeLinecap="round" />
    <path d="M59 20l5 4-5 4" stroke="var(--ink-2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

    <circle cx="84" cy="24" r="6" fill="var(--sky)" stroke="var(--ink)" strokeWidth="2.2" />
    <text x="84" y="48" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink)">{dotLabel}</text>

    <path d="M98 24h24" stroke="var(--ink-2)" strokeWidth="2" strokeLinecap="round" />
    <path d="M118 20l5 4-5 4" stroke="var(--ink-2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

    <line x1="134" y1="31" x2="152" y2="17" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
    <line x1="134" y1="31" x2="152" y2="17" stroke="var(--matcha)" strokeWidth="2.8" strokeLinecap="round" />
    <text x="144" y="48" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink)">{lineLabel}</text>

    <path d="M144 55 C144 66 24 66 24 55" stroke="var(--ink-2)" strokeWidth="1.8" strokeDasharray="3 3" fill="none" />
    <path d="M21 58l3-4 3 4" stroke="var(--ink-2)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const TugOfWarModal: React.FC<TugOfWarModalProps> = ({
  tugOfWar,
  players,
  localPlayerId,
  submittedChoice,
  tugChoices = {},
  committedPlayerIds,
  onSubmitChoice,
}) => {
  const { dict, language } = useTheme();
  const [secondsLeft, setSecondsLeft] = useState(5);
  const [revealingRound, setRevealingRound] = useState<TugOfWarState['lastRoundResult'] | null>(null);
  const lastRevealedRoundRef = useRef<number>(0);

  const isContender = tugOfWar.contenders.includes(localPlayerId);
  const isTurnLimitTie = tugOfWar.reason === 'turn_limit_tie';
  const titleText = isTurnLimitTie ? dict.match.tugTurn20Title : dict.match.tugCenterTitle;
  const subText = isTurnLimitTie ? dict.match.tugTurn20Sub : dict.match.tugCenterSub;

  const displayRound = revealingRound ? revealingRound.round : tugOfWar.round;
  const singleWinnerId =
    revealingRound && !revealingRound.isTie && revealingRound.winners.length === 1
      ? revealingRound.winners[0]
      : tugOfWar.contenders.length === 1
      ? tugOfWar.contenders[0]
      : null;
  const singleWinnerPlayer = singleWinnerId ? players.find((pl) => pl.id === singleWinnerId) ?? null : null;
  const hideTimer = Boolean(revealingRound || singleWinnerId);

  // Trigger ~1.4s reveal phase whenever a new lastRoundResult arrives
  useEffect(() => {
    const res = tugOfWar.lastRoundResult;
    if (!res || res.round <= lastRevealedRoundRef.current) return;
    lastRevealedRoundRef.current = res.round;
    setRevealingRound(res);
    const t = setTimeout(() => {
      setRevealingRound(null);
    }, 1400);
    return () => clearTimeout(t);
  }, [tugOfWar.lastRoundResult]);

  useEffect(() => {
    if (hideTimer) {
      setSecondsLeft(5);
      return;
    }
    setSecondsLeft(5);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [tugOfWar.round, hideTimer]);

  useEffect(() => {
    if (secondsLeft === 0 && isContender && !submittedChoice && !hideTimer) {
      const choices: TugOfWarChoice[] = ['circle', 'dot', 'line'];
      const fallback = choices[Math.floor(Math.random() * choices.length)];
      onSubmitChoice(fallback);
    }
  }, [secondsLeft, isContender, submittedChoice, hideTimer, onSubmitChoice]);

  const choiceLabels: Record<TugOfWarChoice, string> = {
    circle: dict.match.tugCircle,
    dot: dict.match.tugDot,
    line: dict.match.tugLine,
  };

  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - Math.max(0, Math.min(1, secondsLeft / 5)));
  const isUrgent = secondsLeft <= 2;
  const revealContenders = revealingRound ? Object.keys(revealingRound.choices) : [];

  return (
    <div className="cozy-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="tow-title">
      <div
        className="cozy-modal"
        style={{
          maxWidth: '460px',
          width: '100%',
          backgroundColor: 'var(--card)',
        }}
      >
        <div
          className="cozy-card-band"
          style={{ gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <h2
            id="tow-title"
            className="text-title"
            style={{
              fontSize: 'clamp(14px, 3.6vw, 16px)',
              lineHeight: 1.25,
              margin: 0,
              flex: '1 1 auto',
              minWidth: 0,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
            title={titleText}
          >
            {titleText}
          </h2>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <span className="cozy-badge cozy-badge--honey tabular-nums" style={{ whiteSpace: 'nowrap' }}>
              {dict.match.tugRound.replace('{n}', String(displayRound))}
            </span>

            {!hideTimer && (
              /* 5-second circular SVG countdown ring */
              <div
                className={isUrgent ? 'cozy-timer-urgent' : undefined}
                style={{
                  position: 'relative',
                  width: '38px',
                  height: '38px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <svg width="38" height="38" viewBox="0 0 38 38" style={{ transform: 'rotate(-90deg)' }}>
                  <circle cx="19" cy="19" r={radius} fill="var(--card)" stroke="var(--line-soft)" strokeWidth="3.5" />
                  <circle
                    cx="19"
                    cy="19"
                    r={radius}
                    fill="none"
                    stroke={isUrgent ? 'var(--coral)' : 'var(--honey)'}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    style={{ transition: 'stroke-dashoffset 850ms linear' }}
                  />
                </svg>
                <span className="tabular-nums" style={{ position: 'absolute', fontSize: '12px', fontWeight: 800 }}>
                  {secondsLeft}s
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="cozy-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <p className="text-caption" style={{ margin: 0, textAlign: 'center' }}>
            {subText}
          </p>

          {!revealingRound && (
            <TugCycleDiagram
              circleLabel={dict.match.tugCircle}
              dotLabel={dict.match.tugDot}
              lineLabel={dict.match.tugLine}
            />
          )}

          {/* Contender reveal VS layout or picking/ready status row */}
          {revealingRound ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'stretch',
                justifyContent: 'center',
                gap: '6px',
                flexWrap: revealContenders.length > 2 ? 'wrap' : 'nowrap',
              }}
            >
              {revealContenders.map((cid, index) => {
                const p = players.find((pl) => pl.id === cid);
                if (!p) return null;
                const revealedChoice = revealingRound.choices[cid];
                const isRoundWinner = revealingRound.winners.includes(cid);
                const iconSize = revealContenders.length <= 2 ? 40 : 30;

                return (
                  <React.Fragment key={cid}>
                    {index > 0 && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '0 2px',
                          flexShrink: 0,
                        }}
                      >
                        <span
                          className="cozy-badge"
                          style={{
                            fontSize: '11px',
                            fontWeight: 900,
                            letterSpacing: '0.04em',
                            backgroundColor: 'var(--band)',
                            color: 'var(--ink-2)',
                            borderColor: 'var(--line-soft)',
                          }}
                        >
                          VS
                        </span>
                      </div>
                    )}
                    <div
                      className="cozy-card cozy-surface-soft"
                      style={{
                        flex: '1 1 0',
                        minWidth: revealContenders.length > 2 ? '92px' : '0',
                        padding: '10px 8px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '6px',
                        backgroundColor: isRoundWinner ? 'var(--active)' : 'var(--band)',
                        borderColor: isRoundWinner ? 'var(--matcha)' : 'var(--line-soft)',
                        opacity: !revealingRound.isTie && !isRoundWinner ? 0.72 : 1,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', maxWidth: '100%' }}>
                        <PlayerShapeBadge seatIndex={p.seatIndex} size={15} />
                        <span
                          style={{
                            fontSize: '12px',
                            fontWeight: 700,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {p.name}
                        </span>
                      </div>
                      {revealedChoice && (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                          {CHOICE_ITEMS.find((c) => c.id === revealedChoice)?.renderIcon(iconSize)}
                          <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--ink)' }}>
                            {choiceLabels[revealedChoice]}
                          </span>
                        </div>
                      )}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${Math.max(1, tugOfWar.contenders.length)}, minmax(0, 1fr))`,
                gap: '6px',
              }}
            >
              {tugOfWar.contenders.map((cid) => {
                const p = players.find((pl) => pl.id === cid);
                if (!p) return null;
                const hasChosen = Boolean(
                  tugChoices[cid] ||
                    committedPlayerIds?.has(cid) ||
                    (cid === localPlayerId && submittedChoice)
                );

                return (
                  <div
                    key={cid}
                    className="cozy-card cozy-surface-soft"
                    style={{
                      padding: '6px 4px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '3px',
                      backgroundColor: 'var(--band)',
                      borderColor: 'var(--line-soft)',
                    }}
                  >
                    <PlayerShapeBadge seatIndex={p.seatIndex} size={15} />
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        maxWidth: '100%',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {p.name}
                    </span>
                    <span
                      className="text-caption"
                      style={{
                        fontSize: '11px',
                        color: hasChosen ? 'var(--matcha)' : 'var(--ink-2)',
                        fontWeight: 700,
                      }}
                    >
                      {hasChosen ? `✓ ${dict.match.tugReady}` : dict.match.tugPicking}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {singleWinnerPlayer ? (
            <div
              className="cozy-card cozy-card--threshold"
              style={{
                padding: '12px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                backgroundColor: 'var(--threshold)',
                borderColor: 'var(--honey-line)',
              }}
            >
              <span className="text-title" style={{ fontSize: '15px', fontWeight: 900, color: 'var(--ink)' }}>
                {dict.match.resultVictory}
              </span>
              <span className="text-ui" style={{ fontWeight: 800 }}>
                {language === 'en'
                  ? `${singleWinnerPlayer.name} wins Tug of War!`
                  : `${singleWinnerPlayer.name} thắng Giằng Co!`}
              </span>
            </div>
          ) : revealingRound ? (
            <div
              className="cozy-card cozy-card--threshold"
              style={{ padding: '10px', textAlign: 'center', fontWeight: 800 }}
            >
              {revealingRound.isTie
                ? dict.match.tugTieReplay.replace('{n}', String(tugOfWar.round))
                : dict.match.tugRoundWinner.replace(
                    '{name}',
                    revealingRound.winners
                      .map((wid) => players.find((pl) => pl.id === wid)?.name ?? wid)
                      .join(', ')
                  )}
            </div>
          ) : isContender ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
              {CHOICE_ITEMS.map((item) => {
                const selected = submittedChoice === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`cozy-btn ${selected ? 'cozy-btn--selected' : 'cozy-btn--secondary'}`}
                    disabled={submittedChoice !== null}
                    onClick={() => {
                      soundEngine.play('click');
                      onSubmitChoice(item.id);
                    }}
                    style={{
                      minHeight: '72px',
                      flexDirection: 'column',
                      gap: '6px',
                      padding: '8px 4px',
                      backgroundColor: selected ? 'var(--threshold)' : 'var(--card)',
                      borderColor: selected ? 'var(--honey-line)' : undefined,
                    }}
                  >
                    {item.renderIcon(32)}
                    <span style={{ fontSize: '12px', fontWeight: 800 }}>{choiceLabels[item.id]}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="cozy-card cozy-card--threshold" style={{ padding: '10px', textAlign: 'center' }}>
              <span className="text-ui">{dict.match.botThinking}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
