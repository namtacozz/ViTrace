import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { getDict, type I18nDictionary, type Language } from '../../config/i18n';
import { soundEngine } from '../../audio/soundEngine';
import { musicEngine } from '../../audio/musicEngine';
import { profileService, type LastPlayConfig, type PlayerProfile } from '../../services/profileService';
import { subscribeAuthUser, type AuthUserInfo } from '../../services/authService';
import type { AuthModalTab } from '../modals/AuthModal';

export type ThemeMode = 'light' | 'dark-obsidian';

const THEME_STORAGE_KEY = 'vitrace_theme_mode';
const LANG_STORAGE_KEY = 'vitrace_language';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  cycleTheme: () => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  dict: I18nDictionary;
  muted: boolean;
  toggleMute: () => void;
  profile: PlayerProfile;
  refreshProfile: () => void;
  updatePreferences: (prefs: {
    skipAnimations?: boolean;
    skipTutorialHints?: boolean;
    lastPlayConfig?: LastPlayConfig;
  }) => void;
  authUser: AuthUserInfo | null;
  authModalOpen: boolean;
  authModalTab: AuthModalTab;
  openAuthModal: (tab?: AuthModalTab) => void;
  closeAuthModal: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getInitialTheme(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark-obsidian') {
      return stored;
    }
    if (stored === 'dark') {
      return 'dark-obsidian';
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark-obsidian';
    }
  } catch {
    // Fallback to light
  }
  return 'light';
}

function getInitialLanguage(): Language {
  try {
    const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (stored === 'vi' || stored === 'en') {
      return stored;
    }
  } catch {
    // Fallback to vi
  }
  return 'vi';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [profile, setProfile] = useState<PlayerProfile>(() => profileService.getProfile());
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>('login');

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('theme-switching');
    root.setAttribute('data-theme', theme);
    void root.offsetHeight;
    const raf = window.requestAnimationFrame(() => {
      root.classList.remove('theme-switching');
    });
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
    return () => window.cancelAnimationFrame(raf);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
  }, [language]);

  useEffect(() => {
    const unsub = profileService.subscribe((next) => {
      setProfile(next);
      soundEngine.setSkipAnimations(next.skipAnimations);
    });
    soundEngine.setSkipAnimations(profileService.getProfile().skipAnimations);
    musicEngine.setMasterMuted(soundEngine.isMuted());
    void profileService.loadFromFirestore();
    return unsub;
  }, []);

  useEffect(() => {
    return subscribeAuthUser(setAuthUser);
  }, []);

  const openAuthModal = useCallback((tab: AuthModalTab = 'login') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    soundEngine.play('click');
    setThemeState(mode);
  }, []);

  const cycleTheme = useCallback(() => {
    soundEngine.play('click');
    setThemeState((prev) => (prev === 'light' ? 'dark-obsidian' : 'light'));
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    soundEngine.play('click');
    setLanguageState(lang);
  }, []);

  const toggleLanguage = useCallback(() => {
    soundEngine.play('click');
    setLanguageState((prev) => (prev === 'vi' ? 'en' : 'vi'));
  }, []);

  const toggleMute = useCallback(() => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
    musicEngine.setMasterMuted(nextMuted);
    if (!nextMuted) {
      soundEngine.play('click');
    }
  }, []);

  const refreshProfile = useCallback(() => {
    setProfile(profileService.getProfile());
  }, []);

  const updatePreferences = useCallback(
    (prefs: {
      skipAnimations?: boolean;
      skipTutorialHints?: boolean;
      lastPlayConfig?: LastPlayConfig;
    }) => {
      const next = profileService.updatePreferences(prefs);
      setProfile(next);
    },
    []
  );

  const dict = getDict(language);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        cycleTheme,
        language,
        setLanguage,
        toggleLanguage,
        dict,
        muted,
        toggleMute,
        profile,
        refreshProfile,
        updatePreferences,
        authUser,
        authModalOpen,
        authModalTab,
        openAuthModal,
        closeAuthModal,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
