import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppSettings, ConnectedAccount, LocalProgress, SavedGame } from '../types';
import {
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  dbGetGames,
  dbSaveGame,
  loadConnectedAccount,
  loadPlayerName,
  loadProgress,
  loadSettings,
  saveConnectedAccount,
  savePlayerName,
  saveProgress,
  saveSettings,
} from '../services/storage';
import { soundEngine } from '../services/sound';
import { fetchChessComBundle } from '../services/chesscomApi';
import { BOTS } from '../data/bots';
import { LESSONS } from '../data/lessons';
import { TROPHIES, checkNewTrophies } from '../data/trophies';

interface Toast {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'trophy';
}

interface AppContextValue {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  progress: LocalProgress;
  updateProgress: (updater: (prev: LocalProgress) => LocalProgress) => void;
  connectedAccount: ConnectedAccount | null;
  connectUsername: (username: string) => Promise<ConnectedAccount>;
  disconnectAccount: () => void;
  playerDisplayName: string;
  setPlayerDisplayName: (name: string) => void;
  savedGames: SavedGame[];
  savePlayedGame: (game: SavedGame) => Promise<void>;
  refreshSavedGames: () => Promise<void>;
  connectModalOpen: boolean;
  setConnectModalOpen: (open: boolean) => void;
  notify: (message: string, type?: Toast['type']) => void;
  toasts: Toast[];
  dismissToast: (id: string) => void;
  focusMode: boolean;
  setFocusMode: (v: boolean) => void;
  toggleFocusMode: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [progress, setProgress] = useState<LocalProgress>(() => loadProgress());
  const [connectedAccount, setConnectedAccount] = useState<ConnectedAccount | null>(() =>
    loadConnectedAccount()
  );
  const [customName, setCustomName] = useState<string>(() => loadPlayerName());
  const [savedGames, setSavedGames] = useState<SavedGame[]>([]);
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [focusMode, setFocusMode] = useState(false);
  const toggleFocusMode = useCallback(() => setFocusMode((v) => !v), []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    if (type === 'trophy') soundEngine.play('puzzle-good');
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  // Sync UI theme & sound engine settings
  useEffect(() => {
    document.documentElement.setAttribute('data-ui-theme', settings.uiTheme);
    soundEngine.configure({
      pack: settings.soundPack,
      enabled: settings.soundEnabled,
      volume: settings.volume,
    });
    saveSettings(settings);
  }, [settings]);

  // Persist progress and unlock trophies
  useEffect(() => {
    const nextUnlocked = checkNewTrophies(progress, {
      hasConnectedAccount: Boolean(connectedAccount),
      totalLessons: LESSONS.length,
      masterBotIds: BOTS.filter((b) => b.tier === 'master').map((b) => b.id),
      coachBotIds: BOTS.filter((b) => b.tier === 'coach').map((b) => b.id),
    });

    if (nextUnlocked.length > progress.unlockedTrophies.length) {
      const newly = nextUnlocked.filter((id) => !progress.unlockedTrophies.includes(id));
      const updated = { ...progress, unlockedTrophies: nextUnlocked };
      setProgress(updated);
      saveProgress(updated);
      for (const tid of newly) {
        const def = TROPHIES.find((t) => t.id === tid);
        if (def) notify(`Trophy Unlocked: ${def.name}!`, 'trophy');
      }
      return;
    }

    saveProgress(progress);
  }, [progress, connectedAccount, notify]);

  const refreshSavedGames = useCallback(async () => {
    const list = await dbGetGames();
    setSavedGames(list);
  }, []);

  useEffect(() => {
    refreshSavedGames();
  }, [refreshSavedGames]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateProgress = useCallback((updater: (prev: LocalProgress) => LocalProgress) => {
    const today = new Date().toISOString().slice(0, 10);
    setProgress((prev) => {
      const next = updater(prev);
      const act = { ...(next.activityMap || {}) };
      act[today] = (act[today] || 0) + 1;
      let streak = next.dailyStreak || 1;
      if (prev.lastActiveDate !== today) {
        const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        streak = prev.lastActiveDate === yesterday ? streak + 1 : 1;
      }
      return { ...next, activityMap: act, dailyStreak: streak, lastActiveDate: today };
    });
  }, []);

  const connectUsername = useCallback(
    async (username: string) => {
      const bundle = await fetchChessComBundle(username);
      setConnectedAccount(bundle);
      saveConnectedAccount(bundle);
      notify(`Connected @${bundle.username} — ${bundle.recentGames.length} recent games ready to review!`, 'success');
      return bundle;
    },
    [notify]
  );

  const disconnectAccount = useCallback(() => {
    setConnectedAccount(null);
    saveConnectedAccount(null);
    notify('Disconnected Chess.com username.', 'info');
  }, [notify]);

  const setPlayerDisplayName = useCallback((name: string) => {
    setCustomName(name);
    savePlayerName(name);
  }, []);

  const savePlayedGame = useCallback(
    async (game: SavedGame) => {
      await dbSaveGame(game);
      await refreshSavedGames();
    },
    [refreshSavedGames]
  );

  const playerDisplayName =
    customName || connectedAccount?.profile?.name || connectedAccount?.username || 'You';

  return (
    <AppContext.Provider
      value={{
        settings: settings || DEFAULT_SETTINGS,
        updateSettings,
        progress: progress || DEFAULT_PROGRESS,
        updateProgress,
        connectedAccount,
        connectUsername,
        disconnectAccount,
        playerDisplayName,
        setPlayerDisplayName,
        savedGames,
        savePlayedGame,
        refreshSavedGames,
        connectModalOpen,
        setConnectModalOpen,
        notify,
        toasts,
        dismissToast,
        focusMode,
        setFocusMode,
        toggleFocusMode,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
