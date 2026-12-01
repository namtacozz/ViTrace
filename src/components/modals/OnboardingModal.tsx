import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '../layout/ThemeContext';
import { AVATAR_IDS, profileService, type AvatarId } from '../../services/profileService';
import { AvatarIcon } from '../common/PenVisuals';
import { soundEngine } from '../../audio/soundEngine';
import { telemetryService } from '../../services/telemetryService';

export interface OnboardingModalProps {
  open: boolean;
  onComplete: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ open, onComplete }) => {
  const { dict, profile } = useTheme();
  const isDefaultPlayerName =
    profile.displayName.startsWith('Player ') ||
    profile.displayName.startsWith('Người chơi ');
  const [name, setName] = useState(isDefaultPlayerName ? '' : profile.displayName);
  const [avatarId, setAvatarId] = useState<AvatarId>(profile.avatarId);
  const openedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    if (open) {
      openedAtRef.current = Date.now();
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    const finalName = trimmed || profile.displayName;
    soundEngine.play('click');
    soundEngine.vibrate(12);
    telemetryService.logOnboardingCompleted({
      durationMs: Date.now() - openedAtRef.current,
      changedDefaultName: Boolean(trimmed && trimmed !== profile.displayName),
    });
    profileService.completeOnboarding(finalName, avatarId);
    onComplete();
  };

  return (
    <div
      className="cozy-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={dict.settings.onboardingTitle}
      style={{ zIndex: 1100 }}
    >
      <div className="cozy-modal" style={{ maxWidth: 460 }}>
        <div className="cozy-card-band">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
            <img
              src="/logo.png"
              alt="ViTrace"
              width={28}
              height={28}
              style={{ borderRadius: 8, border: '1.5px solid var(--line)' }}
            />
            <h2 className="text-title">{dict.settings.onboardingTitle}</h2>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="cozy-card-body"
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}
        >
          <p className="text-ui" style={{ margin: 0, color: 'var(--ink-2)' }}>
            {dict.settings.onboardingPrompt}
          </p>

          <div className="cozy-field">
            <label htmlFor="onboarding-name" className="cozy-label">
              {dict.settings.displayName}
            </label>
            <input
              id="onboarding-name"
              className="cozy-input"
              value={name}
              maxLength={24}
              placeholder={dict.settings.displayNamePlaceholder}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>

          <div className="cozy-field">
            <span className="cozy-label">{dict.settings.chooseAvatar}</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 'var(--sp-2)' }}>
              {AVATAR_IDS.map((id) => {
                const selected = avatarId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      soundEngine.play('click');
                      setAvatarId(id);
                    }}
                    className={`cozy-card ${selected ? 'cozy-card--selected' : 'cozy-card--interactive'}`}
                    style={{
                      minHeight: 48,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 6,
                    }}
                    aria-pressed={selected}
                    aria-label={id}
                  >
                    <AvatarIcon avatarId={id} size={26} />
                  </button>
                );
              })}
            </div>
          </div>

          <button type="submit" className="cozy-btn cozy-btn--lg cozy-btn--primary" style={{ width: '100%' }}>
            {dict.settings.startPlaying}
          </button>
        </form>
      </div>
    </div>
  );
};
