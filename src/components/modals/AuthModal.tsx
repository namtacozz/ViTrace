import React, { useEffect, useState } from 'react';
import { useTheme } from '../layout/ThemeContext';
import { CloseIconButton } from '../common/PenVisuals';
import { soundEngine } from '../../audio/soundEngine';
import { isFirebaseConfigured } from '../../services/firebase';
import {
  isValidUsername,
  loginWithGoogle,
  loginWithUsername,
  logoutUser,
  registerWithUsername,
} from '../../services/authService';

export type AuthModalTab = 'login' | 'register';

export interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: AuthModalTab;
}

const EyeIcon: React.FC<{ visible: boolean }> = ({ visible }) => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {visible ? (
      <>
        <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-3.17 4.49" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </>
    ) : (
      <>
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </>
    )}
  </svg>
);

const GoogleGIcon: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M21.8 12.23c0-.72-.06-1.41-.18-2.08H12v3.94h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.5z"
      fill="var(--sky)"
    />
    <path
      d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.98-3.46.98-2.66 0-4.92-1.8-5.73-4.22H2.86v2.64A10 10 0 0 0 12 22z"
      fill="var(--matcha)"
    />
    <path
      d="M6.27 13.73A6 6 0 0 1 5.95 12c0-.6.11-1.18.32-1.73V7.63H2.86A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.37l3.2-2.64z"
      fill="var(--honey)"
    />
    <path
      d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.75 2 12 2A10 10 0 0 0 2.86 7.63l3.41 2.64C7.08 7.85 9.34 6.05 12 6.05z"
      fill="var(--coral)"
    />
  </svg>
);

function mapAuthError(err: unknown, language: 'vi' | 'en'): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'firebase/not-configured':
      return language === 'vi'
        ? 'Firebase chưa được cấu hình. Xem docs/FIREBASE_SETUP.md để thiết lập.'
        : 'Firebase is not configured yet. See docs/FIREBASE_SETUP.md for setup.';
    case 'auth/invalid-username':
      return language === 'vi'
        ? 'Tên đăng nhập gồm 3 đến 20 ký tự (chữ cái, số, dấu gạch dưới).'
        : 'Username must be 3 to 20 characters (letters, numbers, underscore).';
    case 'auth/username-already-in-use':
    case 'auth/email-already-in-use':
      return language === 'vi'
        ? 'Tên đăng nhập này đã được sử dụng. Hãy chọn tên khác.'
        : 'This username is already taken. Please choose another.';
    case 'auth/weak-password':
      return language === 'vi'
        ? 'Mật khẩu cần ít nhất 6 ký tự.'
        : 'Password must be at least 6 characters.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/invalid-email':
      return language === 'vi'
        ? 'Sai tên đăng nhập hoặc mật khẩu.'
        : 'Incorrect username or password.';
    case 'auth/too-many-requests':
      return language === 'vi'
        ? 'Thử quá nhiều lần. Vui lòng đợi một lát rồi thử lại.'
        : 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return language === 'vi'
        ? 'Cửa sổ đăng nhập Google đã bị đóng.'
        : 'Google sign-in popup was closed.';
    case 'auth/network-request-failed':
      return language === 'vi'
        ? 'Lỗi kết nối mạng. Vui lòng kiểm tra internet.'
        : 'Network error. Please check your internet connection.';
    case 'auth/redirect-started':
      return language === 'vi'
        ? 'Đang chuyển hướng sang trang đăng nhập Google...'
        : 'Redirecting to Google sign-in...';
    default:
      return language === 'vi'
        ? 'Không thể đăng nhập lúc này. Vui lòng thử lại.'
        : 'Unable to sign in right now. Please try again.';
  }
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  initialTab = 'login',
}) => {
  const { language, dict, authUser } = useTheme();
  const [tab, setTab] = useState<AuthModalTab>(initialTab);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setError(null);
    setShowPassword(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, initialTab, onClose]);

  if (!open) return null;

  const isSignedInAccount = Boolean(authUser && authUser.provider !== 'anonymous');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);

    const trimmedUser = username.trim();
    if (tab === 'register' && !isValidUsername(trimmedUser)) {
      soundEngine.play('error');
      setError(mapAuthError({ code: 'auth/invalid-username' }, language));
      return;
    }
    if (!trimmedUser) {
      soundEngine.play('error');
      setError(mapAuthError({ code: 'auth/invalid-username' }, language));
      return;
    }
    if (password.length < 6) {
      soundEngine.play('error');
      setError(mapAuthError({ code: 'auth/weak-password' }, language));
      return;
    }

    setBusy(true);
    soundEngine.play('click');
    try {
      if (tab === 'register') {
        await registerWithUsername(trimmedUser, password);
      } else {
        await loginWithUsername(trimmedUser, password);
      }
      setUsername('');
      setPassword('');
      onClose();
    } catch (err) {
      soundEngine.play('error');
      setError(mapAuthError(err, language));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    soundEngine.play('click');
    try {
      await loginWithGoogle();
      onClose();
    } catch (err) {
      soundEngine.play('error');
      setError(mapAuthError(err, language));
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    if (busy) return;
    setBusy(true);
    soundEngine.play('click');
    try {
      await logoutUser();
      onClose();
    } catch (err) {
      soundEngine.play('error');
      setError(mapAuthError(err, language));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="cozy-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={language === 'vi' ? 'Tài khoản ViTrace' : 'ViTrace Account'}
      style={{ zIndex: 120 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.play('click');
          onClose();
        }
      }}
    >
      <div className="cozy-modal" style={{ maxWidth: 440 }}>
        <div className="cozy-card-band" style={{ padding: '12px 16px' }}>
          <h2 className="text-title">
            {isSignedInAccount
              ? language === 'vi'
                ? 'Tài khoản của bạn'
                : 'Your Account'
              : tab === 'login'
                ? language === 'vi'
                  ? 'Đăng nhập'
                  : 'Sign In'
                : language === 'vi'
                  ? 'Đăng ký tài khoản'
                  : 'Create Account'}
          </h2>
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
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}
        >
          {!isFirebaseConfigured && (
            <div
              className="cozy-card cozy-card--threshold"
              style={{
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <strong className="text-ui" style={{ fontWeight: 800 }}>
                {language === 'vi'
                  ? 'Chưa cấu hình Firebase'
                  : 'Firebase Not Configured'}
              </strong>
              <span className="text-caption" style={{ color: 'var(--ink)' }}>
                {language === 'vi'
                  ? 'Để bật đăng nhập tài khoản và phòng PvP trực tuyến, hãy làm theo hướng dẫn trong file docs/FIREBASE_SETUP.md.'
                  : 'To enable account login and online PvP rooms, follow the setup guide in docs/FIREBASE_SETUP.md.'}
              </span>
            </div>
          )}

          {isSignedInAccount && authUser ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
              <div
                className="cozy-card"
                style={{
                  padding: 'var(--sp-3)',
                  backgroundColor: 'var(--band)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <strong className="text-title">{authUser.displayName}</strong>
                  <span className="cozy-badge cozy-badge--matcha" style={{ fontSize: 11.5 }}>
                    {authUser.provider === 'google'
                      ? 'Google'
                      : language === 'vi'
                        ? 'Tài khoản'
                        : 'Password'}
                  </span>
                </div>
                {authUser.username && (
                  <span className="text-mono" style={{ color: 'var(--ink-2)' }}>
                    @{authUser.username}
                  </span>
                )}
                {authUser.email && authUser.provider === 'google' && (
                  <span className="text-caption" style={{ color: 'var(--ink-2)' }}>
                    {authUser.email}
                  </span>
                )}
                <span className="text-caption" style={{ color: 'var(--ink-2)' }}>
                  {language === 'vi'
                    ? 'Tiến trình Hộp Bút và Mực đang được đồng bộ đám mây.'
                    : 'Your pen collection and Ink are synced to the cloud.'}
                </span>
              </div>

              {error && <span className="cozy-error-text">{error}</span>}

              <button
                type="button"
                className="cozy-btn cozy-btn--lg cozy-btn--danger"
                disabled={busy}
                onClick={handleLogout}
                style={{ width: '100%', minHeight: 46 }}
              >
                {language === 'vi' ? 'Đăng xuất' : 'Sign Out'}
              </button>
            </div>
          ) : (
            <>
              {/* Tabs: Login / Register */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-2)' }}>
                <button
                  type="button"
                  className={`cozy-btn cozy-btn--sm ${tab === 'login' ? 'cozy-btn--primary' : 'cozy-btn--secondary'}`}
                  style={{ minHeight: 44 }}
                  aria-pressed={tab === 'login'}
                  onClick={() => {
                    soundEngine.play('click');
                    setTab('login');
                    setError(null);
                  }}
                >
                  {language === 'vi' ? 'Đăng nhập' : 'Sign In'}
                </button>
                <button
                  type="button"
                  className={`cozy-btn cozy-btn--sm ${tab === 'register' ? 'cozy-btn--primary' : 'cozy-btn--secondary'}`}
                  style={{ minHeight: 44 }}
                  aria-pressed={tab === 'register'}
                  onClick={() => {
                    soundEngine.play('click');
                    setTab('register');
                    setError(null);
                  }}
                >
                  {language === 'vi' ? 'Đăng ký' : 'Register'}
                </button>
              </div>

              <form
                onSubmit={handleSubmit}
                style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}
              >
                <div className="cozy-field">
                  <label htmlFor="auth-username" className="cozy-label">
                    {language === 'vi' ? 'Tên đăng nhập' : 'Username'}
                  </label>
                  <input
                    id="auth-username"
                    className="cozy-input"
                    type="text"
                    autoComplete="username"
                    value={username}
                    maxLength={40}
                    disabled={busy || !isFirebaseConfigured}
                    placeholder={
                      tab === 'register'
                        ? language === 'vi'
                          ? 'VD: vit_pro_99 (3-20 ký tự)'
                          : 'e.g. vit_pro_99 (3-20 chars)'
                        : language === 'vi'
                          ? 'Nhập tên đăng nhập'
                          : 'Enter username'
                    }
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (error) setError(null);
                    }}
                  />
                  {tab === 'register' && (
                    <span className="text-caption">
                      {language === 'vi'
                        ? 'Chỉ dùng chữ cái không dấu, số và dấu gạch dưới (_).'
                        : 'Letters, numbers, and underscores (_) only.'}
                    </span>
                  )}
                </div>

                <div className="cozy-field">
                  <label htmlFor="auth-password" className="cozy-label">
                    {language === 'vi' ? 'Mật khẩu' : 'Password'}
                  </label>
                  <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
                    <input
                      id="auth-password"
                      className="cozy-input"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                      value={password}
                      maxLength={64}
                      disabled={busy || !isFirebaseConfigured}
                      placeholder={
                        language === 'vi'
                          ? 'Ít nhất 6 ký tự'
                          : 'At least 6 characters'
                      }
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                    />
                    <button
                      type="button"
                      className="cozy-btn cozy-btn--sm cozy-btn--secondary"
                      onClick={() => {
                        soundEngine.play('click');
                        setShowPassword((v) => !v);
                      }}
                      aria-label={
                        showPassword
                          ? language === 'vi'
                            ? 'Ẩn mật khẩu'
                            : 'Hide password'
                          : language === 'vi'
                            ? 'Hiện mật khẩu'
                            : 'Show password'
                      }
                      style={{ minWidth: 44, minHeight: 44, padding: '0 10px', flexShrink: 0 }}
                    >
                      <EyeIcon visible={showPassword} />
                    </button>
                  </div>
                </div>

                {error && <span className="cozy-error-text">{error}</span>}

                <button
                  type="submit"
                  className="cozy-btn cozy-btn--lg cozy-btn--primary"
                  disabled={busy || !isFirebaseConfigured}
                  style={{ width: '100%', minHeight: 48 }}
                >
                  {busy
                    ? language === 'vi'
                      ? 'Đang xử lý...'
                      : 'Please wait...'
                    : tab === 'login'
                      ? language === 'vi'
                        ? 'Đăng nhập'
                        : 'Sign In'
                      : language === 'vi'
                        ? 'Tạo tài khoản'
                        : 'Create Account'}
                </button>
              </form>

              {/* Divider */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--sp-2)',
                  margin: '2px 0',
                }}
              >
                <span style={{ flex: 1, borderTop: '2px dashed var(--line-soft)' }} />
                <span className="text-caption" style={{ color: 'var(--ink-2)' }}>
                  {language === 'vi' ? 'hoặc' : 'or'}
                </span>
                <span style={{ flex: 1, borderTop: '2px dashed var(--line-soft)' }} />
              </div>

              {/* Google Sign-In */}
              <button
                type="button"
                className="cozy-btn cozy-btn--lg cozy-btn--secondary"
                disabled={busy || !isFirebaseConfigured}
                onClick={handleGoogleSignIn}
                style={{ width: '100%', minHeight: 48 }}
              >
                <GoogleGIcon />
                <span>
                  {language === 'vi'
                    ? 'Tiếp tục với Google (Gmail)'
                    : 'Continue with Google (Gmail)'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
