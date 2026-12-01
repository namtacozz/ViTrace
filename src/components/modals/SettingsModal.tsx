import React, { useEffect, useState } from 'react';
import { useTheme, type ThemeMode } from '../layout/ThemeContext';
import { AVATAR_IDS, profileService } from '../../services/profileService';
import { isFirebaseConfigured } from '../../services/firebase';
import { logoutUser } from '../../services/authService';
import { AvatarIcon, CloseIconButton } from '../common/PenVisuals';
import { soundEngine } from '../../audio/soundEngine';
import { musicEngine } from '../../audio/musicEngine';
import { MAX_TELEMETRY_EVENTS, telemetryService } from '../../services/telemetryService';

export interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const THEME_SWATCHES: Record<ThemeMode, [string, string, string]> = {
  light: ['#FAF2E6', '#F7CA63', '#342923'],
  'dark-obsidian': ['#181818', '#E5B94C', '#E6E6E6'],
};

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
  const {
    dict,
    profile,
    theme,
    setTheme,
    language,
    setLanguage,
    muted,
    toggleMute,
    authUser,
    openAuthModal,
  } = useTheme();
  const [loggingOut, setLoggingOut] = useState(false);
  const [volumePct, setVolumePct] = useState<number>(() => Math.round(soundEngine.getVolume() * 100));
  const [bgmMuted, setBgmMuted] = useState<boolean>(() => musicEngine.isBgmMuted());
  const [bgmVolumePct, setBgmVolumePct] = useState<number>(() => Math.round(musicEngine.getBgmVolume() * 100));

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [nameSaved, setNameSaved] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [restoreInput, setRestoreInput] = useState('');
  const [restoreStatus, setRestoreStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [telemetryCount, setTelemetryCount] = useState<number>(() => telemetryService.getEventCount());
  const [telemetryNotice, setTelemetryNotice] = useState<'idle' | 'exported' | 'cleared'>('idle');

  useEffect(() => {
    setDisplayName(profile.displayName);
  }, [profile.displayName]);

  useEffect(() => {
    if (!open) return;
    setShowRecovery(false);
    setTelemetryCount(telemetryService.getEventCount());
    setTelemetryNotice('idle');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const themes: { id: ThemeMode; label: string }[] = [
    { id: 'light', label: dict.themes.light },
    { id: 'dark-obsidian', label: dict.themes.darkObsidian },
  ];

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) return;
    soundEngine.play('click');
    profileService.updateDisplayName(trimmed);
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 1800);
  };

  const handleCopyRecovery = async () => {
    soundEngine.play('click');
    try {
      await navigator.clipboard.writeText(profile.recoveryCode);
      setCopiedRecovery(true);
      setTimeout(() => setCopiedRecovery(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.play('click');
    const res = await profileService.restoreByRecoveryCode(restoreInput);
    if (res.ok) {
      setRestoreStatus('success');
      setRestoreInput('');
    } else {
      soundEngine.play('error');
      setRestoreStatus('error');
    }
  };

  const handleExportTelemetry = () => {
    soundEngine.play('click');
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
    const blob = new Blob([telemetryService.exportJson()], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vitrace-telemetry-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setTelemetryNotice('exported');
    setTimeout(() => setTelemetryNotice('idle'), 2000);
  };

  const handleClearTelemetry = () => {
    soundEngine.play('click');
    telemetryService.clear();
    setTelemetryCount(0);
    setTelemetryNotice('cleared');
    setTimeout(() => setTelemetryNotice('idle'), 2000);
  };

  return (
    <div
      className="cozy-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={dict.settings.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.play('click');
          onClose();
        }
      }}
    >
      <div className="cozy-modal" style={{ maxWidth: 740 }}>
        <div className="cozy-card-band" style={{ padding: '12px 16px' }}>
          <h2 className="text-title">{dict.settings.title}</h2>
          <CloseIconButton
            onClick={() => {
              soundEngine.play('click');
              onClose();
            }}
            label={dict.app.close}
          />
        </div>

        <div
          className="cozy-card-body"
          style={{
            padding: '14px 16px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 'var(--sp-4)',
            alignItems: 'start',
          }}
        >
          {/* Left Column: Appearance, Sound & Stats */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
          <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
            <h3 className="text-ui" style={{ margin: 0, color: 'var(--ink)', fontWeight: 800 }}>
              {dict.settings.appearanceGroup}
            </h3>

            <div className="cozy-field">
              <span className="cozy-label">{dict.themes.label}</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--sp-2)' }}>
                {themes.map((t) => {
                  const active = theme === t.id;
                  const swatches = THEME_SWATCHES[t.id];
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={`cozy-btn cozy-btn--sm ${active ? 'cozy-btn--primary' : 'cozy-btn--secondary'}`}
                      onClick={() => setTheme(t.id)}
                      aria-pressed={active}
                      style={{ flexDirection: 'column', gap: 4, padding: '6px', minHeight: 50 }}
                    >
                      <span style={{ display: 'inline-flex', gap: 3 }}>
                        {swatches.map((hex, i) => (
                          <span
                            key={i}
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: 999,
                              backgroundColor: hex,
                              border: '1px solid var(--line)',
                            }}
                          />
                        ))}
                      </span>
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="cozy-field">
              <span className="cozy-label">{dict.settings.languageLabel}</span>
              <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
                <button
                  type="button"
                  className={`cozy-btn cozy-btn--sm ${language === 'vi' ? 'cozy-btn--primary' : 'cozy-btn--secondary'}`}
                  style={{ flex: 1, minHeight: 44 }}
                  onClick={() => setLanguage('vi')}
                >
                  Tiếng Việt (VI)
                </button>
                <button
                  type="button"
                  className={`cozy-btn cozy-btn--sm ${language === 'en' ? 'cozy-btn--primary' : 'cozy-btn--secondary'}`}
                  style={{ flex: 1, minHeight: 44 }}
                  onClick={() => setLanguage('en')}
                >
                  English (EN)
                </button>
              </div>
            </div>

            <div className="cozy-field">
              <span className="cozy-label">{language === 'en' ? 'Sound' : 'Âm thanh'}</span>
              <button
                type="button"
                className={`cozy-btn cozy-btn--sm ${muted ? 'cozy-btn--secondary' : 'cozy-btn--matcha'}`}
                aria-pressed={!muted}
                onClick={toggleMute}
                style={{ minHeight: 44, justifyContent: 'space-between', padding: '0 12px' }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    {muted ? (
                      <>
                        <line x1="22" y1="9" x2="16" y2="15" />
                        <line x1="16" y1="9" x2="22" y2="15" />
                      </>
                    ) : (
                      <>
                        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                        <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                      </>
                    )}
                  </svg>
                  <span>{language === 'en' ? 'Sound Effects' : 'Hiệu ứng âm thanh'}</span>
                </span>
                <span className="cozy-badge cozy-badge--common" style={{ fontSize: 11 }}>
                  {muted ? (language === 'en' ? 'Muted' : 'Đang tắt') : (language === 'en' ? 'On' : 'Đang bật')}
                </span>
              </button>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  marginTop: 6,
                  opacity: muted ? 0.5 : 1,
                }}
              >
                <span className="text-caption" style={{ minWidth: 64 }}>
                  {language === 'en' ? 'Volume' : 'Âm lượng'}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={volumePct}
                  aria-label={language === 'en' ? 'Sound volume' : 'Âm lượng'}
                  disabled={muted}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setVolumePct(next);
                    soundEngine.setVolume(next / 100);
                  }}
                  style={{ flex: 1, accentColor: 'var(--coral)', cursor: muted ? 'not-allowed' : 'pointer' }}
                />
                <strong className="text-mono tabular-nums" style={{ fontSize: 12, minWidth: 36, textAlign: 'right' }}>
                  {volumePct}%
                </strong>
              </div>

              <button
                type="button"
                className={`cozy-btn cozy-btn--sm ${muted || bgmMuted ? 'cozy-btn--secondary' : 'cozy-btn--matcha'}`}
                aria-pressed={!muted && !bgmMuted}
                disabled={muted}
                onClick={() => {
                  const next = musicEngine.toggleBgmMute();
                  setBgmMuted(next);
                  soundEngine.play('click');
                }}
                style={{ minHeight: 44, justifyContent: 'space-between', padding: '0 12px', marginTop: 8, opacity: muted ? 0.5 : 1 }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 18V5l12-2v13" />
                    <circle cx="6" cy="18" r="3" />
                    <circle cx="18" cy="16" r="3" />
                  </svg>
                  <span>{language === 'en' ? 'Background Music' : 'Nhạc nền (BGM)'}</span>
                </span>
                <span className="cozy-badge cozy-badge--common" style={{ fontSize: 11 }}>
                  {muted || bgmMuted ? (language === 'en' ? 'Off' : 'Đang tắt') : (language === 'en' ? 'On' : 'Đang bật')}
                </span>
              </button>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  marginTop: 6,
                  opacity: muted || bgmMuted ? 0.5 : 1,
                }}
              >
                <span className="text-caption" style={{ minWidth: 64 }}>
                  {language === 'en' ? 'Music Vol' : 'Âm nhạc'}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={bgmVolumePct}
                  aria-label={language === 'en' ? 'Background music volume' : 'Âm lượng nhạc nền'}
                  disabled={muted || bgmMuted}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setBgmVolumePct(next);
                    musicEngine.setBgmVolume(next / 100);
                  }}
                  style={{ flex: 1, accentColor: 'var(--sky)', cursor: muted || bgmMuted ? 'not-allowed' : 'pointer' }}
                />
                <strong className="text-mono tabular-nums" style={{ fontSize: 12, minWidth: 36, textAlign: 'right' }}>
                  {bgmVolumePct}%
                </strong>
              </div>
            </div>
          </section>

          <hr className="cozy-divider" style={{ margin: 0 }} />

          {/* Stats (bottom half of Left Column) */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <h3 className="text-ui" style={{ margin: 0, color: 'var(--ink)', fontWeight: 800 }}>
              {dict.settings.statsTitle}
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--sp-2)' }}>
              <div className="cozy-card" style={{ padding: '6px 8px', textAlign: 'center' }}>
                <div className="text-caption">{dict.settings.matchesToday}</div>
                <strong className="text-hud-number">{profile.dailyMatchesCount}/12</strong>
              </div>
              <div className="cozy-card" style={{ padding: '6px 8px', textAlign: 'center' }}>
                <div className="text-caption">{dict.settings.totalWins}</div>
                <strong className="text-hud-number">{profile.totalWins}</strong>
              </div>
              <div className="cozy-card" style={{ padding: '6px 8px', textAlign: 'center' }}>
                <div className="text-caption">{dict.settings.totalMatches}</div>
                <strong className="text-hud-number">{profile.totalMatches}</strong>
              </div>
            </div>
            <span className="text-caption">{dict.home.dailyRewardRuleNote}</span>
          </section>

          <hr className="cozy-divider" style={{ margin: 0 }} />

          {/* Playtest Telemetry */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-2)' }}>
              <h3 className="text-ui" style={{ margin: 0, color: 'var(--ink)', fontWeight: 800 }}>
                {dict.settings.telemetryGroup}
              </h3>
              <span className="text-mono tabular-nums" style={{ fontSize: 12, color: 'var(--ink-2)', fontWeight: 700 }}>
                {dict.settings.telemetryStoredCount
                  .replace('{count}', String(telemetryCount))
                  .replace('{max}', String(MAX_TELEMETRY_EVENTS))}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="cozy-btn cozy-btn--sm cozy-btn--secondary"
                style={{ flex: 1, minHeight: 44 }}
                onClick={handleExportTelemetry}
              >
                {telemetryNotice === 'exported' ? dict.settings.telemetryExported : dict.settings.telemetryExportBtn}
              </button>
              <button
                type="button"
                className="cozy-btn cozy-btn--sm cozy-btn--danger"
                style={{ flex: 1, minHeight: 44 }}
                onClick={handleClearTelemetry}
              >
                {telemetryNotice === 'cleared' ? dict.settings.telemetryCleared : dict.settings.telemetryClearBtn}
              </button>
            </div>
            <span className="text-caption" style={{ color: 'var(--ink-2)' }}>
              {dict.settings.telemetryLocalOnlyNote}
            </span>
          </section>
          </div>

          {/* Right Column: Profile & Avatar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
            <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
              <h3 className="text-ui" style={{ margin: 0, color: 'var(--ink)', fontWeight: 800 }}>
                {dict.settings.profileGroup}
              </h3>

              <div className="cozy-field">
                <span className="cozy-label">{dict.settings.chooseAvatar}</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '6px' }}>
                  {AVATAR_IDS.map((id) => {
                    const selected = profile.avatarId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          soundEngine.play('click');
                          profileService.updateAvatar(id);
                        }}
                        className={`cozy-card ${selected ? 'cozy-card--selected' : 'cozy-card--interactive'}`}
                        style={{
                          minHeight: 44,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: 4,
                        }}
                        aria-pressed={selected}
                        aria-label={id}
                      >
                        <AvatarIcon avatarId={id} size={22} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={handleSaveName} className="cozy-field">
                <label htmlFor="settings-display-name" className="cozy-label">
                  {dict.settings.displayName}
                </label>
                <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
                  <input
                    id="settings-display-name"
                    className="cozy-input"
                    value={displayName}
                    maxLength={24}
                    placeholder={dict.settings.displayNamePlaceholder}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="cozy-btn cozy-btn--secondary"
                    style={{ whiteSpace: 'nowrap', flexShrink: 0, minHeight: 44 }}
                  >
                    {nameSaved ? dict.app.saved : dict.app.save}
                  </button>
                </div>
              </form>

              <hr className="cozy-divider" style={{ margin: '4px 0' }} />

              {/* Account & Cloud Sync */}
              <div className="cozy-field">
                <span className="cozy-label">
                  {language === 'vi' ? 'Tài khoản' : 'Account'}
                </span>
                {authUser && authUser.provider !== 'anonymous' ? (
                  <div
                    className="cozy-card"
                    style={{
                      padding: '10px 12px',
                      backgroundColor: 'var(--band)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                        <strong className="text-ui" style={{ fontWeight: 800 }}>
                          {authUser.displayName}
                        </strong>
                        <span className="text-caption" style={{ color: 'var(--ink-2)' }}>
                          {authUser.username
                            ? `@${authUser.username}`
                            : authUser.email ?? 'Google'}
                        </span>
                      </div>
                      <span className="cozy-badge cozy-badge--matcha" style={{ fontSize: 11 }}>
                        {authUser.provider === 'google'
                          ? 'Google'
                          : language === 'vi'
                            ? 'Đã đăng nhập'
                            : 'Signed in'}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="cozy-btn cozy-btn--sm cozy-btn--danger"
                      disabled={loggingOut}
                      style={{ minHeight: 44 }}
                      onClick={async () => {
                        soundEngine.play('click');
                        setLoggingOut(true);
                        try {
                          await logoutUser();
                        } finally {
                          setLoggingOut(false);
                        }
                      }}
                    >
                      {loggingOut
                        ? language === 'vi'
                          ? 'Đang đăng xuất...'
                          : 'Signing out...'
                        : language === 'vi'
                          ? 'Đăng xuất'
                          : 'Sign Out'}
                    </button>
                  </div>
                ) : (
                  <div
                    className="cozy-card"
                    style={{
                      padding: '10px 12px',
                      backgroundColor: 'var(--band)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span className="text-caption" style={{ color: 'var(--ink-2)' }}>
                      {language === 'vi'
                        ? 'Chưa đăng nhập tài khoản'
                        : 'Not signed in'}
                    </span>
                    <button
                      type="button"
                      className="cozy-btn cozy-btn--sm cozy-btn--primary"
                      style={{ minHeight: 44 }}
                      onClick={() => {
                        soundEngine.play('click');
                        onClose();
                        openAuthModal('login');
                      }}
                    >
                      {language === 'vi' ? 'Đăng nhập / Đăng ký' : 'Sign In / Register'}
                    </button>
                  </div>
                )}
              </div>

              {isFirebaseConfigured ? (
                <>
                  <div className="cozy-field">
                    <span className="cozy-label">{dict.settings.recoveryCode}</span>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 'var(--sp-2)',
                        padding: '6px 10px',
                        borderRadius: 'var(--radius-input)',
                        border: '2px solid var(--line-soft)',
                        backgroundColor: 'var(--input)',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span className="text-mono" style={{ fontWeight: 700, letterSpacing: '0.08em' }}>
                        {showRecovery ? profile.recoveryCode : '••••••••••'}
                      </span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="cozy-btn cozy-btn--sm cozy-btn--secondary"
                          style={{ whiteSpace: 'nowrap' }}
                          onClick={() => {
                            soundEngine.play('click');
                            setShowRecovery((v) => !v);
                          }}
                        >
                          {showRecovery ? dict.settings.hideCode : dict.settings.showCode}
                        </button>
                        <button
                          type="button"
                          className="cozy-btn cozy-btn--sm cozy-btn--soft"
                          style={{ whiteSpace: 'nowrap' }}
                          onClick={handleCopyRecovery}
                        >
                          {copiedRecovery ? dict.app.copied : dict.app.copy}
                        </button>
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleRestore} className="cozy-field">
                    <label htmlFor="settings-restore-code" className="cozy-label">
                      {dict.settings.restoreTitle}
                    </label>
                    <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
                      <input
                        id="settings-restore-code"
                        className="cozy-input text-mono"
                        value={restoreInput}
                        placeholder={dict.settings.restorePlaceholder}
                        onChange={(e) => {
                          setRestoreInput(e.target.value);
                          if (restoreStatus !== 'idle') setRestoreStatus('idle');
                        }}
                      />
                      <button
                        type="submit"
                        className="cozy-btn cozy-btn--secondary"
                        style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                      >
                        {dict.settings.restoreBtn}
                      </button>
                    </div>
                    {restoreStatus === 'success' && (
                      <span className="text-caption" style={{ color: 'var(--matcha)', fontWeight: 700 }}>
                        {dict.settings.restoreSuccess}
                      </span>
                    )}
                    {restoreStatus === 'error' && (
                      <span className="cozy-error-text">{dict.errors.invalidRecoveryCode}</span>
                    )}
                  </form>
                </>
              ) : null}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
