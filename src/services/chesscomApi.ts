import { ChessComGame, ConnectedAccount } from '../types';
import { apiUrl, BACKEND_URL } from '../config';

const CHESSCOM_PUB = 'https://api.chess.com/pub';

async function fetchDirectJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 404) throw new Error('NOT_FOUND');
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

async function fetchDirectBundle(clean: string, original: string): Promise<ConnectedAccount> {
  let profile: any;
  try {
    profile = await fetchDirectJson(`${CHESSCOM_PUB}/player/${encodeURIComponent(clean)}`);
  } catch (err: any) {
    if (err?.message === 'NOT_FOUND') {
      throw new Error(`No Chess.com player found named "${original}".`);
    }
    throw new Error(`Could not reach Chess.com API (${err?.message || 'error'}).`);
  }

  const [stats, archivesData] = await Promise.all([
    fetchDirectJson(`${CHESSCOM_PUB}/player/${encodeURIComponent(clean)}/stats`).catch(() => ({})),
    fetchDirectJson(`${CHESSCOM_PUB}/player/${encodeURIComponent(clean)}/games/archives`).catch(() => ({
      archives: [],
    })),
  ]);

  const archives: string[] = Array.isArray(archivesData?.archives) ? archivesData.archives : [];
  let recentGames: ChessComGame[] = [];

  if (archives.length > 0) {
    const latest = await fetchDirectJson(archives[archives.length - 1]).catch(() => ({ games: [] }));
    if (Array.isArray(latest?.games)) {
      recentGames = [...latest.games].reverse();
    }
    if (recentGames.length < 25 && archives.length > 1) {
      const prev = await fetchDirectJson(archives[archives.length - 2]).catch(() => ({ games: [] }));
      if (Array.isArray(prev?.games)) {
        recentGames = recentGames.concat([...prev.games].reverse());
      }
    }
  }

  return {
    username: profile?.username || clean,
    profile,
    stats: stats || {},
    archives: archives.slice().reverse(),
    recentGames: recentGames.slice(0, 60),
    syncedAt: Date.now(),
  };
}

export async function fetchChessComBundle(username: string): Promise<ConnectedAccount> {
  const clean = username.trim().toLowerCase();
  if (!clean) throw new Error('Please enter a valid Chess.com username.');

  // On static hosts (like Netlify without a separate backend), call Chess.com public API directly.
  // On local dev / Render backend, try our cached proxy first and fall back automatically if unavailable.
  const isNetlifyStatic =
    !BACKEND_URL &&
    typeof window !== 'undefined' &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname) &&
    !window.location.hostname.endsWith('.trycloudflare.com') &&
    !window.location.hostname.endsWith('.onrender.com');

  if (!isNetlifyStatic) {
    try {
      const res = await fetch(apiUrl(`/api/chesscom/player/${encodeURIComponent(clean)}/bundle`));
      if (res.ok) {
        const data = await res.json();
        return {
          username: data.profile?.username || clean,
          profile: data.profile,
          stats: data.stats || {},
          archives: data.archives || [],
          recentGames: data.recentGames || [],
          syncedAt: Date.now(),
        };
      }
      if (res.status === 404 && res.headers.get('content-type')?.includes('application/json')) {
        const body = await res.json().catch(() => ({}));
        if (body?.error && !String(body.error).includes('API route')) {
          throw new Error(`No Chess.com player found named "${username}".`);
        }
      }
    } catch (err: any) {
      if (err?.message?.startsWith('No Chess.com player')) throw err;
      // Otherwise fall through to direct Chess.com public API!
    }
  }

  return fetchDirectBundle(clean, username);
}

export async function fetchChessComMonthGames(
  username: string,
  year: string,
  month: string
): Promise<ChessComGame[]> {
  const clean = username.trim().toLowerCase();
  const padded = String(month).padStart(2, '0');
  try {
    const res = await fetch(
      apiUrl(`/api/chesscom/player/${encodeURIComponent(clean)}/games/${year}/${padded}`)
    );
    if (res.ok) {
      const data = await res.json();
      return Array.isArray(data.games) ? [...data.games].reverse() : [];
    }
  } catch {}

  const direct = await fetchDirectJson(
    `${CHESSCOM_PUB}/player/${encodeURIComponent(clean)}/games/${year}/${padded}`
  );
  return Array.isArray(direct?.games) ? [...direct.games].reverse() : [];
}

export async function fetchChessComDailyPuzzle(): Promise<{
  title: string;
  fen: string;
  pgn: string;
  url: string;
  image?: string;
} | null> {
  try {
    const res = await fetch(apiUrl('/api/chesscom/puzzle'));
    if (res.ok) return await res.json();
  } catch {}
  try {
    return await fetchDirectJson(`${CHESSCOM_PUB}/puzzle`);
  } catch {
    return null;
  }
}

export function extractCountryCode(countryUrl?: string): string {
  if (!countryUrl) return '';
  const parts = countryUrl.split('/');
  return (parts[parts.length - 1] || '').toUpperCase();
}

export function getBestRating(stats: ConnectedAccount['stats']): number {
  const vals = [
    stats.chess_rapid?.last?.rating,
    stats.chess_blitz?.last?.rating,
    stats.chess_bullet?.last?.rating,
    stats.chess_daily?.last?.rating,
  ].filter((v): v is number => typeof v === 'number' && v > 0);
  return vals.length > 0 ? Math.max(...vals) : 1200;
}
