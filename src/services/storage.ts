import { AppSettings, ConnectedAccount, GameReviewResult, LocalProgress, SavedGame } from '../types';

export const DEFAULT_SETTINGS: AppSettings = {
  boardTheme: 'green',
  pieceSet: 'staunton',
  soundPack: 'standard',
  soundEnabled: true,
  volume: 0.72,
  uiTheme: 'dark',
  animationSpeed: 'normal',
  coordinates: 'inside',
  moveMethod: 'both',
  highlightLegalMoves: true,
  highlightLastMove: true,
  autoQueen: false,
  confirmResign: true,
  enablePremoves: true,
  showEvalBar: true,
  showCoachBubbles: true,
  showMoveBadges: true,
  showThreats: false,
  lowTimeWarning: true,
  arrowColor: '#f59e0b',
  flipOnTurnLocal: false,
};

export const DEFAULT_PROGRESS: LocalProgress = {
  gamesPlayed: 0,
  wins: 0,
  losses: 0,
  draws: 0,
  reviewsRun: 0,
  brilliantsFound: 0,
  greatsFound: 0,
  botsDefeated: [],
  challengeBotsDefeated: [],
  puzzleRating: 1200,
  puzzlesSolved: 0,
  puzzleStreak: 0,
  bestPuzzleStreak: 0,
  bestRush3m: 0,
  bestRush5m: 0,
  bestRushSurvival: 0,
  lessonsCompleted: [],
  endgamesCompleted: [],
  visionBest: 0,
  dailyStreak: 1,
  lastActiveDate: new Date().toISOString().slice(0, 10),
  unlockedTrophies: ['welcome'],
  activityMap: { [new Date().toISOString().slice(0, 10)]: 1 },
  checkmateWins: 0,
  friendGamesPlayed: 0,
};

const KEYS = {
  settings: 'openboard:settings:v1',
  progress: 'openboard:progress:v1',
  account: 'openboard:account:v1',
  playerName: 'openboard:playerName:v1',
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings) {
  try {
    localStorage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch {}
}

export function loadProgress(): LocalProgress {
  try {
    const raw = localStorage.getItem(KEYS.progress);
    if (!raw) return DEFAULT_PROGRESS;
    return { ...DEFAULT_PROGRESS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: LocalProgress) {
  try {
    localStorage.setItem(KEYS.progress, JSON.stringify(progress));
  } catch {}
}

export function loadConnectedAccount(): ConnectedAccount | null {
  try {
    const raw = localStorage.getItem(KEYS.account);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveConnectedAccount(account: ConnectedAccount | null) {
  try {
    if (!account) localStorage.removeItem(KEYS.account);
    else localStorage.setItem(KEYS.account, JSON.stringify(account));
  } catch {}
}

export function loadPlayerName(): string {
  return localStorage.getItem(KEYS.playerName) || '';
}

export function savePlayerName(name: string) {
  localStorage.setItem(KEYS.playerName, name);
}

// IndexedDB for Saved Games & Full Game Reviews
const DB_NAME = 'openboard_db';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('games')) {
        db.createObjectStore('games', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('reviews')) {
        db.createObjectStore('reviews', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function dbSaveGame(game: SavedGame): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('games', 'readwrite');
      tx.objectStore('games').put(game);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function dbGetGames(): Promise<SavedGame[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('games', 'readonly');
      const req = tx.objectStore('games').getAll();
      req.onsuccess = () => {
        const list = (req.result || []) as SavedGame[];
        list.sort((a, b) => b.date - a.date);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function dbDeleteGame(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('games', 'readwrite');
      tx.objectStore('games').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function dbSaveReview(review: GameReviewResult): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('reviews', 'readwrite');
      tx.objectStore('reviews').put(review);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function dbGetReview(id: string): Promise<GameReviewResult | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('reviews', 'readonly');
      const req = tx.objectStore('reviews').get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function dbGetAllReviews(): Promise<GameReviewResult[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('reviews', 'readonly');
      const req = tx.objectStore('reviews').getAll();
      req.onsuccess = () => {
        const list = (req.result || []) as GameReviewResult[];
        list.sort((a, b) => b.createdAt - a.createdAt);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function exportAllData(): Promise<string> {
  const games = await dbGetGames();
  const reviews = await dbGetAllReviews();
  return JSON.stringify(
    {
      app: 'OpenBoard',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: loadSettings(),
      progress: loadProgress(),
      account: loadConnectedAccount(),
      games,
      reviews,
    },
    null,
    2
  );
}

export async function importAllData(jsonText: string): Promise<void> {
  const parsed = JSON.parse(jsonText);
  if (parsed.settings) saveSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
  if (parsed.progress) saveProgress({ ...DEFAULT_PROGRESS, ...parsed.progress });
  if (parsed.account) saveConnectedAccount(parsed.account);
  if (Array.isArray(parsed.games)) {
    for (const g of parsed.games) await dbSaveGame(g);
  }
  if (Array.isArray(parsed.reviews)) {
    for (const r of parsed.reviews) await dbSaveReview(r);
  }
}

export async function clearAllData(): Promise<void> {
  localStorage.removeItem(KEYS.settings);
  localStorage.removeItem(KEYS.progress);
  localStorage.removeItem(KEYS.account);
  localStorage.removeItem(KEYS.playerName);
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(['games', 'reviews'], 'readwrite');
      tx.objectStore('games').clear();
      tx.objectStore('reviews').clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
}
