import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ECONOMY_CONFIG } from '../../config/economy';
import { ALL_PEN_IDS, DECK_STRUCTURE } from '../../config/pens';
import { useTheme } from '../layout/ThemeContext';
import { soundEngine } from '../../audio/soundEngine';
import { telemetryService } from '../../services/telemetryService';

export interface GuideModalProps {
  open: boolean;
  onClose: () => void;
}

const GUIDE_TOTAL_STEPS = 4;

export const GuideModal: React.FC<GuideModalProps> = ({ open, onClose }) => {
  const { dict, language } = useTheme();
  const [step, setStep] = useState(0);
  const openedAtRef = useRef<number>(Date.now());
  const stepRef = useRef<number>(0);

  const handleCloseWithTelemetry = useCallback(
    (action: 'close' | 'complete') => {
      telemetryService.logGuideFunnel({
        stepIndex: stepRef.current,
        totalSteps: GUIDE_TOTAL_STEPS,
        action,
        durationMs: Date.now() - openedAtRef.current,
      });
      onClose();
    },
    [onClose]
  );

  useEffect(() => {
    if (!open) return;
    setStep(0);
    stepRef.current = 0;
    openedAtRef.current = Date.now();
    telemetryService.logGuideFunnel({
      stepIndex: 0,
      totalSteps: GUIDE_TOTAL_STEPS,
      action: 'open',
      durationMs: 0,
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseWithTelemetry('close');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleCloseWithTelemetry]);

  if (!open) return null;

  const isVi = language === 'vi';
  const turnSec = ECONOMY_CONFIG.match.turnDurationSeconds;
  const totalPens = ALL_PEN_IDS.length;
  const formattedDeckRequirement = dict.deck.requirement
    .replace('{common}', String(DECK_STRUCTURE.common))
    .replace('{rare}', String(DECK_STRUCTURE.rare))
    .replace('{epic}', String(DECK_STRUCTURE.epic))
    .replace('{legendary}', String(DECK_STRUCTURE.legendary));

  const steps = [
    {
      badge: isVi ? 'Bước 1 / 4' : 'Step 1 / 4',
      title: isVi ? 'Đích đến: Ô Tâm' : 'Goal: Center Cell',
      desc: isVi
        ? '2 đến 4 người xuất phát từ các góc của bàn cờ 9×9 và chạy đua về ô Tâm; ai chạm ô Tâm trước sẽ thắng ngay.'
        : '2 to 4 players start from opposite corners of the 9×9 board and race to the Center cell; first to reach it wins immediately.',
      tip: '',
      visual: (
        <svg width="132" height="132" viewBox="0 0 100 100" style={{ border: '2px solid var(--line)', borderRadius: 12, backgroundColor: 'var(--band)' }}>
          <rect x="8" y="8" width="18" height="18" rx="4" fill="var(--p0-color)" stroke="var(--line)" strokeWidth="1.5" />
          <rect x="74" y="74" width="18" height="18" rx="4" fill="var(--p1-color)" stroke="var(--line)" strokeWidth="1.5" />
          <rect x="40" y="40" width="20" height="20" rx="5" fill="var(--honey)" stroke="var(--line)" strokeWidth="2" />
          <path d="M28 28L38 38" stroke="var(--ink)" strokeWidth="2" strokeDasharray="3 3" />
          <path d="M72 72L62 62" stroke="var(--ink)" strokeWidth="2" strokeDasharray="3 3" />
        </svg>
      ),
    },
    {
      badge: isVi ? 'Bước 2 / 4' : 'Step 2 / 4',
      title: isVi ? 'Mỗi lượt: Chọn Đi hoặc Vẽ' : 'Each Turn: Move or Draw',
      desc: dict.home.rule2,
      tip: isVi
        ? `Bạn có ${turnSec} giây mỗi lượt để chọn Di chuyển 1 bước hoặc dùng cây Bút đang cầm. Mọi lệnh giải quyết đồng thời.`
        : `You have ${turnSec} seconds per turn to either Move 1 step or Draw with your current pen. All intents resolve simultaneously.`,
      visual: (
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div className="cozy-card" style={{ padding: '10px 14px', backgroundColor: 'var(--active)', textAlign: 'center' }}>
            <strong className="text-ui">{dict.match.moveAction}</strong>
            <div className="text-caption">1 {isVi ? 'ô' : 'step'}</div>
          </div>
          <strong className="text-title">/</strong>
          <div className="cozy-card" style={{ padding: '10px 14px', backgroundColor: 'var(--sky-soft)', textAlign: 'center' }}>
            <strong className="text-ui">{dict.match.drawAction}</strong>
            <div className="text-caption">{isVi ? 'Kỹ năng Bút' : 'Pen skill'}</div>
          </div>
        </div>
      ),
    },
    {
      badge: isVi ? 'Bước 3 / 4' : 'Step 3 / 4',
      title: isVi ? 'Luật Lối Thoát & Giằng Co' : 'Exit Law & Tug-of-War',
      desc: `${dict.home.rule3} ${dict.home.rule4}`,
      tip: isVi
        ? 'Vạch đặt ở khe giữa hai ô. Pha Vẽ giải quyết theo thứ tự Thường, Hiếm, Sử thi, Huyền thoại trước rồi đến pha Đi đồng thời. Cùng chạm ô Tâm sẽ bước vào Giằng Co (Vòng / Chấm / Gạch).'
        : 'Walls sit on edges between two cells. Draw effects resolve by rarity (Common, Rare, Epic, Legendary) before simultaneous Moves. Reaching the Center together triggers Tug-of-War (Circle / Dot / Line).',
      visual: (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="cozy-badge cozy-badge--matcha">{dict.match.tugCircle}</span>
          <span className="cozy-badge cozy-badge--sky">{dict.match.tugDot}</span>
          <span className="cozy-badge cozy-badge--honey">{dict.match.tugLine}</span>
        </div>
      ),
    },
    {
      badge: isVi ? 'Bước 4 / 4' : 'Step 4 / 4',
      title: isVi ? 'Hộp Bút 12 Cây & Roll Mực' : '12-Pen Deck & Ink Roll',
      desc: formattedDeckRequirement,
      tip: isVi
        ? `Thắng PvP +${ECONOMY_CONFIG.inkRewards.win} Mực, Thua +${ECONOMY_CONFIG.inkRewards.loss} Mực (ván có Bot +${ECONOMY_CONFIG.inkRewards.botWin}/+${ECONOMY_CONFIG.inkRewards.botLoss}). Dùng ${ECONOMY_CONFIG.roll.cost} Mực để Roll mở khóa thêm Bút Hiếm, Sử thi và Huyền thoại trong ${totalPens} cây Bút!`
        : `PvP Win +${ECONOMY_CONFIG.inkRewards.win} Ink, Loss +${ECONOMY_CONFIG.inkRewards.loss} Ink (Bot match +${ECONOMY_CONFIG.inkRewards.botWin}/+${ECONOMY_CONFIG.inkRewards.botLoss}). Spend ${ECONOMY_CONFIG.roll.cost} Ink to roll and unlock Rare, Epic & Legendary pens out of ${totalPens} pens!`,
      visual: (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="cozy-badge cozy-badge--common">{DECK_STRUCTURE.common} {dict.rarities.common}</span>
          <span className="cozy-badge cozy-badge--rare">{DECK_STRUCTURE.rare} {dict.rarities.rare}</span>
          <span className="cozy-badge cozy-badge--epic">{DECK_STRUCTURE.epic} {dict.rarities.epic}</span>
          <span className="cozy-badge cozy-badge--legendary">{DECK_STRUCTURE.legendary} {dict.rarities.legendary}</span>
        </div>
      ),
    },
  ];

  const current = steps[step];

  const goToStep = (nextStep: number) => {
    const clamped = Math.max(0, Math.min(steps.length - 1, nextStep));
    stepRef.current = clamped;
    setStep(clamped);
    telemetryService.logGuideFunnel({
      stepIndex: clamped,
      totalSteps: steps.length,
      action: 'step',
      durationMs: Date.now() - openedAtRef.current,
    });
  };

  return (
    <div
      className="cozy-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={dict.home.interactiveGuide}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.play('click');
          handleCloseWithTelemetry('close');
        }
      }}
    >
      <div className="cozy-modal" style={{ maxWidth: 520 }}>
        <div className="cozy-card-band">
          <h2 className="text-title">{dict.home.interactiveGuide}</h2>
          <button
            type="button"
            className="cozy-btn cozy-btn--sm cozy-btn--secondary"
            style={{ minHeight: '44px' }}
            onClick={() => {
              soundEngine.play('click');
              handleCloseWithTelemetry('close');
            }}
          >
            {dict.app.close}
          </button>
        </div>

        <div className="cozy-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="cozy-badge cozy-badge--honey">{current.badge}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {steps.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Step ${idx + 1}`}
                  onClick={() => {
                    soundEngine.play('click');
                    goToStep(idx);
                  }}
                  style={{
                    width: idx === step ? 22 : 10,
                    height: 10,
                    borderRadius: 999,
                    border: '2px solid var(--line)',
                    backgroundColor: idx === step ? 'var(--honey)' : 'var(--band)',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                />
              ))}
            </div>
          </div>

          <div
            className="cozy-card"
            style={{
              padding: 'var(--sp-4)',
              backgroundColor: 'var(--input)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 'var(--sp-3)',
              textAlign: 'center',
            }}
          >
            {current.visual}
            <h3 className="text-title">{current.title}</h3>
            <p className="text-body" style={{ margin: 0 }}>
              {current.desc}
            </p>
            {current.tip && (
              <p className="text-caption" style={{ margin: 0 }}>
                {current.tip}
              </p>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: step > 0 ? 'space-between' : 'flex-end', gap: 'var(--sp-2)' }}>
            {step > 0 && (
              <button
                type="button"
                className="cozy-btn cozy-btn--secondary"
                style={{ minHeight: '44px' }}
                onClick={() => {
                  soundEngine.play('click');
                  goToStep(step - 1);
                }}
              >
                {dict.app.back}
              </button>
            )}

            {step < steps.length - 1 ? (
              <button
                type="button"
                className="cozy-btn cozy-btn--primary"
                style={{ minHeight: '44px' }}
                onClick={() => {
                  soundEngine.play('click');
                  goToStep(step + 1);
                }}
              >
                {isVi ? 'Tiếp theo' : 'Next'}
              </button>
            ) : (
              <button
                type="button"
                className="cozy-btn cozy-btn--matcha"
                style={{ minHeight: '44px' }}
                onClick={() => {
                  soundEngine.play('click');
                  handleCloseWithTelemetry('complete');
                }}
              >
                {dict.settings.startPlaying}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
