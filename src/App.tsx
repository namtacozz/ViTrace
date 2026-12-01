import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AppShell, type AppRoute } from './components/layout/AppShell';
import { useTheme } from './components/layout/ThemeContext';
import { roomService, type RoomData } from './services/roomService';
import { HomePage } from './pages/HomePage';
import { GuideModal } from './components/modals/GuideModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { OnboardingModal } from './components/modals/OnboardingModal';
import { CloseIconButton } from './components/common/PenVisuals';
import { soundEngine } from './audio/soundEngine';
import { musicEngine } from './audio/musicEngine';
import { telemetryService } from './services/telemetryService';

const LobbyPage = lazy(() => import('./pages/LobbyPage').then((m) => ({ default: m.LobbyPage })));
const DeckPage = lazy(() => import('./pages/DeckPage').then((m) => ({ default: m.DeckPage })));
const RollPage = lazy(() => import('./pages/RollPage').then((m) => ({ default: m.RollPage })));
const MatchPage = lazy(() => import('./pages/MatchPage').then((m) => ({ default: m.MatchPage })));

type HubModal = 'roll' | 'deck' | 'lobby' | null;

export default function App() {
  const { profile, dict, theme, language } = useTheme();
  const devScenario =
    import.meta.env.DEV && typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('devScenario')?.trim() || null
      : null;

  const [route, setRoute] = useState<'home' | 'match'>(() =>
    devScenario && devScenario !== 'lobby' ? 'match' : 'home'
  );

  useEffect(() => {
    musicEngine.setContext(route === 'match' ? 'match' : 'home', theme);
  }, [route, theme]);
  const [activeModal, setActiveModal] = useState<HubModal>(null);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(() =>
    devScenario && devScenario !== 'lobby' ? 'DEVQA' : null
  );
  const [activeRoom, setActiveRoom] = useState<RoomData | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deckDirty, setDeckDirty] = useState(false);
  const [returnToLobbyAfterDeck, setReturnToLobbyAfterDeck] = useState(false);

  // Log session_start once on mount + read ?room=CODE URL param on initial load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room')?.trim().toUpperCase();
    telemetryService.logSessionStart({
      isReturning: profile.hasOnboarded || profile.totalMatches > 0,
      fromInviteLink: Boolean(code),
      viewportW: window.innerWidth,
      viewportH: window.innerHeight,
      theme,
      lang: language,
    });
    if (!code || code.length !== 5) return;

    let cancelled = false;
    void roomService.joinRoom(code, profile).then((res) => {
      if (cancelled) return;
      if (res.ok && res.room) {
        setActiveRoomCode(res.room.code);
        setActiveRoom(res.room);
        if (res.room.status === 'playing') {
          setRoute('match');
          setActiveModal(null);
        } else {
          setRoute('home');
          setActiveModal('lobby');
        }
      }
    });

    return () => {
      cancelled = true;
    };
    // Only run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dev-only: initialize local lobby room for ?devScenario=lobby
  useEffect(() => {
    if (!import.meta.env.DEV || devScenario !== 'lobby') return;
    let cancelled = false;
    void roomService
      .createRoom({ mode: 'bot', maxPlayers: 2, hostProfile: profile, botCount: 0 })
      .then((room) => {
        if (cancelled) return;
        setActiveRoomCode(room.code);
        setActiveRoom(room);
        setRoute('home');
        setActiveModal('lobby');
      });
    return () => {
      cancelled = true;
    };
    // Only run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to active room updates
  useEffect(() => {
    if (import.meta.env.DEV && devScenario && devScenario !== 'lobby') {
      return;
    }
    if (!activeRoomCode) {
      setActiveRoom(null);
      return;
    }

    const unsub = roomService.subscribeRoom(activeRoomCode, (room) => {
      setActiveRoom(room);
      if (!room) {
        setActiveRoomCode(null);
        setRoute('home');
        setActiveModal((prev) => (prev === 'lobby' ? null : prev));
        return;
      }
      if (room.status === 'playing') {
        setRoute('match');
        setActiveModal(null);
      } else if (room.status === 'waiting') {
        setRoute((prev) => {
          if (prev === 'match') {
            setActiveModal('lobby');
            return 'home';
          }
          return prev;
        });
      }
    });

    return unsub;
  }, [activeRoomCode, devScenario]);

  const closeHubModal = useCallback(() => {
    if (activeModal === 'deck' && deckDirty) {
      if (!window.confirm(dict.deck.unsavedDeckWarning)) {
        return;
      }
      setDeckDirty(false);
    }
    soundEngine.play('click');
    if (activeModal === 'deck' && returnToLobbyAfterDeck && activeRoomCode && activeRoom) {
      setReturnToLobbyAfterDeck(false);
      setActiveModal('lobby');
      return;
    }
    setReturnToLobbyAfterDeck(false);
    setActiveModal(null);
  }, [activeModal, deckDirty, dict.deck.unsavedDeckWarning, returnToLobbyAfterDeck, activeRoomCode, activeRoom]);

  // Escape key closes active fullscreen hub modal (when no sub-dialog is open)
  useEffect(() => {
    if (!activeModal || guideOpen || settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeHubModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, guideOpen, settingsOpen, closeHubModal]);

  const handleNavigate = (next: AppRoute) => {
    if (next === 'settings') {
      setSettingsOpen(true);
      return;
    }
    if (next === 'roll' || next === 'deck') {
      setActiveModal(next);
      return;
    }
    if (next === 'lobby') {
      if (activeRoomCode && activeRoom) {
        setActiveModal('lobby');
      }
      return;
    }
    if (next === 'home') {
      setRoute('home');
      setActiveModal(null);
    }
  };

  const handleEnterLobby = (room: RoomData) => {
    setActiveRoomCode(room.code);
    setActiveRoom(room);
    setRoute('home');
    setActiveModal('lobby');
  };

  const handleStartQuickMatch = (room: RoomData) => {
    setActiveRoomCode(room.code);
    setActiveRoom(room);
    setActiveModal(null);
    setRoute('match');
  };

  const handleLeaveRoom = () => {
    setActiveRoomCode(null);
    setActiveRoom(null);
    setActiveModal(null);
    setRoute('home');
  };

  const handleExitMatch = (returnTo: 'home' | 'lobby' = 'home') => {
    if (returnTo === 'lobby' && activeRoomCode && activeRoom) {
      setRoute('home');
      setActiveModal('lobby');
      return;
    }
    if (activeRoomCode) {
      const isOnline = Boolean(activeRoom && activeRoom.mode === 'online' && !activeRoom.isOfflineFallback);
      const activePid = roomService.getActivePlayerId(profile.deviceId, isOnline);
      void roomService.leaveRoom(activeRoomCode, activePid);
    }
    setActiveRoomCode(null);
    setActiveRoom(null);
    setActiveModal(null);
    setRoute('home');
  };

  const modalTitle =
    activeModal === 'roll'
      ? dict.nav.roll
      : activeModal === 'deck'
        ? dict.nav.deck
        : activeModal === 'lobby'
          ? dict.lobby.title
          : '';

  const lazyFallback = (
    <div
      role="status"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '220px',
        color: 'var(--ink-2)',
        fontWeight: 700,
      }}
    >
      {language === 'vi' ? 'Đang tải...' : 'Loading...'}
    </div>
  );

  return (
    <>
      <AppShell
        activeRoute={route}
        onNavigate={handleNavigate}
        hasActiveRoom={Boolean(activeRoomCode)}
        hideChrome={route === 'match'}
        onOpenSettings={() => setSettingsOpen(true)}
      >
        {route === 'home' && (
          <HomePage
            onEnterLobby={handleEnterLobby}
            onStartQuickMatch={handleStartQuickMatch}
            onOpenGuide={() => setGuideOpen(true)}
            onOpenRoll={() => setActiveModal('roll')}
            onOpenDeck={() => setActiveModal('deck')}
          />
        )}

        {route === 'match' && activeRoomCode && (
          <Suspense fallback={lazyFallback}>
            <MatchPage
              roomCode={activeRoomCode}
              onExitMatch={handleExitMatch}
              onGoToRoll={() => {
                setRoute('home');
                setActiveModal('roll');
              }}
            />
          </Suspense>
        )}
      </AppShell>

      {route === 'home' && activeModal && (
        <div
          className="cozy-fullscreen-modal"
          role="dialog"
          aria-modal="true"
          aria-label={modalTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeHubModal();
            }
          }}
        >
          <div className="cozy-fullscreen-modal-card">
            {activeModal === 'lobby' && (
              <div className="cozy-fullscreen-modal-header">
                <h2 className="text-title" style={{ margin: 0 }}>
                  {modalTitle}
                </h2>
                <CloseIconButton onClick={closeHubModal} label={dict.app.close} />
              </div>
            )}
            <div
              className={`cozy-fullscreen-modal-body ${
                activeModal === 'roll' || activeModal === 'deck'
                  ? 'cozy-fullscreen-modal-body--no-scroll'
                  : ''
              }`}
            >
              <Suspense fallback={lazyFallback}>
                {activeModal === 'roll' && (
                  <RollPage onGoToHome={closeHubModal} onClose={closeHubModal} />
                )}
                {activeModal === 'deck' && (
                  <DeckPage onDirtyChange={setDeckDirty} onClose={closeHubModal} />
                )}
                {activeModal === 'lobby' && activeRoom && (
                  <LobbyPage
                    room={activeRoom}
                    onLeaveRoom={handleLeaveRoom}
                    onGoToDeck={() => {
                      setReturnToLobbyAfterDeck(true);
                      setActiveModal('deck');
                    }}
                  />
                )}
              </Suspense>
            </div>
          </div>
        </div>
      )}

      <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <OnboardingModal
        open={!profile.hasOnboarded && !(import.meta.env.DEV && Boolean(devScenario))}
        onComplete={() => setGuideOpen(true)}
      />
    </>
  );
}
