import React from 'react';
import { useTheme } from './ThemeContext';
import { formatInk } from '../../config/i18n';
import { soundEngine } from '../../audio/soundEngine';
import { AuthModal } from '../modals/AuthModal';

export type AppRoute = 'home' | 'lobby' | 'match' | 'deck' | 'roll' | 'settings';

export interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  hasActiveRoom?: boolean;
  hideChrome?: boolean;
  onOpenSettings?: () => void;
  children: React.ReactNode;
}

const SettingsIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z" />
  </svg>
);

const InkDropIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="var(--sky-soft)" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 2.5C12 2.5 5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5z" />
  </svg>
);

const SoundIcon = ({ muted }: { muted: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    {muted ? (
      <>
        <line x1="22" y1="9" x2="16" y2="15" />
        <line x1="16" y1="9" x2="22" y2="15" />
      </>
    ) : (
      <>
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        <path d="M18.5 5.5a9 9 0 0 1 0 13" />
      </>
    )}
  </svg>
);

const AccountIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

export const AppShell: React.FC<AppShellProps> = ({
  activeRoute,
  onNavigate,
  hideChrome = false,
  onOpenSettings,
  children,
}) => {
  const {
    language,
    dict,
    muted,
    toggleMute,
    profile,
    authUser,
    authModalOpen,
    authModalTab,
    openAuthModal,
    closeAuthModal,
  } = useTheme();

  const isSignedInAccount = Boolean(authUser && authUser.provider !== 'anonymous');
  const accountLabel = isSignedInAccount && authUser
    ? authUser.username
      ? `@${authUser.username}`
      : authUser.displayName
    : language === 'vi'
      ? 'Đăng nhập'
      : 'Sign In';

  if (activeRoute === 'match' || hideChrome) {
    return (
      <div className="cozy-shell" style={{ display: 'block', paddingBottom: 0 }}>
        {children}
      </div>
    );
  }

  return (
    <div className="cozy-shell">
      <div className="cozy-workspace">
        <header className="cozy-topbar">
          {/* Left: Logo + ViTrace title */}
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              onNavigate('home');
            }}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--sp-2)',
              color: 'var(--ink)',
              minHeight: '44px',
            }}
            title={dict.app.title}
          >
            <img
              src="/logo.png"
              alt="ViTrace"
              width={36}
              height={36}
              style={{
                borderRadius: 10,
                border: '2px solid var(--line)',
                backgroundColor: 'var(--card)',
                objectFit: 'contain',
              }}
            />
            <strong className="text-title" style={{ letterSpacing: '-0.01em' }}>
              {dict.app.title}
            </strong>
          </button>

          {/* Right: Mực pill -> Account/Login pill -> Settings -> Sound */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
            <div className="cozy-pill tabular-nums" title={dict.app.ink} style={{ minHeight: '40px' }}>
              <InkDropIcon />
              <span>{formatInk(profile.ink, language)}</span>
              <span className="text-caption">{dict.app.ink}</span>
            </div>

            <button
              type="button"
              className={`cozy-btn cozy-btn--sm ${isSignedInAccount ? 'cozy-btn--matcha' : 'cozy-btn--soft'}`}
              onClick={() => {
                soundEngine.play('click');
                openAuthModal('login');
              }}
              title={
                isSignedInAccount
                  ? language === 'vi'
                    ? 'Tài khoản của bạn'
                    : 'Your account'
                  : language === 'vi'
                    ? 'Đăng nhập hoặc đăng ký'
                    : 'Sign in or register'
              }
              style={{
                minHeight: '44px',
                borderRadius: 'var(--radius-pill)',
                padding: '0 14px',
                maxWidth: 168,
              }}
            >
              <AccountIcon />
              <span
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {accountLabel}
              </span>
            </button>

            <button
              type="button"
              className="cozy-btn cozy-btn--sm cozy-btn--secondary"
              onClick={() => {
                soundEngine.play('click');
                if (onOpenSettings) {
                  onOpenSettings();
                } else {
                  onNavigate('settings');
                }
              }}
              title={dict.nav.settings}
              aria-label={dict.nav.settings}
              style={{ minHeight: '44px', minWidth: '44px', padding: '0 10px' }}
            >
              <SettingsIcon />
            </button>

            <button
              type="button"
              className="cozy-btn cozy-btn--sm cozy-btn--secondary"
              onClick={toggleMute}
              title={muted ? dict.audio.unmute : dict.audio.mute}
              aria-label={muted ? dict.audio.unmute : dict.audio.mute}
              style={{ minHeight: '44px', minWidth: '44px', padding: '0 10px' }}
            >
              <SoundIcon muted={muted} />
            </button>
          </div>
        </header>

        <main className="cozy-main">{children}</main>
      </div>
      <AuthModal
        open={authModalOpen}
        onClose={closeAuthModal}
        initialTab={authModalTab}
      />
    </div>
  );
};
