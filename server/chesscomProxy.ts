import { Router, Request, Response } from 'express';

const router = Router();

interface CacheEntry {
  data: any;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();
const DEFAULT_TTL = 5 * 60 * 1000; // 5 min
const ARCHIVE_TTL = 30 * 60 * 1000; // 30 min
const PUZZLE_TTL = 60 * 60 * 1000; // 1 hour

const USER_AGENT = 'OpenBoard-Showcase/1.0 (https://openboard.local)';

async function fetchJsonCached(url: string, ttl = DEFAULT_TTL): Promise<{ status: number; data: any }> {
  const now = Date.now();
  const cached = cache.get(url);
  if (cached && cached.expiresAt > now) {
    return { status: 200, data: cached.data };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) {
      return { status: res.status, data: { error: `Upstream HTTP ${res.status}` } };
    }
    const data = await res.json();
    cache.set(url, { data, expiresAt: now + ttl });
    if (cache.size > 400) {
      // prune oldest
      const keys = Array.from(cache.keys()).slice(0, 100);
      for (const k of keys) cache.delete(k);
    }
    return { status: 200, data };
  } catch (err: any) {
    clearTimeout(timeout);
    return { status: 502, data: { error: err?.message || 'Failed to fetch from Chess.com API' } };
  }
}

function sanitizeUsername(raw: string): string {
  return String(raw || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
}

// Player profile
router.get('/player/:username', async (req: Request, res: Response) => {
  const username = sanitizeUsername(String(req.params.username));
  if (!username) {
    res.status(400).json({ error: 'Invalid username' });
    return;
  }
  const result = await fetchJsonCached(`https://api.chess.com/pub/player/${username}`, DEFAULT_TTL);
  res.status(result.status).json(result.data);
});

// Player stats
router.get('/player/:username/stats', async (req: Request, res: Response) => {
  const username = sanitizeUsername(String(req.params.username));
  if (!username) {
    res.status(400).json({ error: 'Invalid username' });
    return;
  }
  const result = await fetchJsonCached(`https://api.chess.com/pub/player/${username}/stats`, DEFAULT_TTL);
  res.status(result.status).json(result.data);
});

// Player clubs
router.get('/player/:username/clubs', async (req: Request, res: Response) => {
  const username = sanitizeUsername(String(req.params.username));
  if (!username) {
    res.status(400).json({ error: 'Invalid username' });
    return;
  }
  const result = await fetchJsonCached(`https://api.chess.com/pub/player/${username}/clubs`, ARCHIVE_TTL);
  res.status(result.status).json(result.data);
});

// Monthly game archive list
router.get('/player/:username/games/archives', async (req: Request, res: Response) => {
  const username = sanitizeUsername(String(req.params.username));
  if (!username) {
    res.status(400).json({ error: 'Invalid username' });
    return;
  }
  const result = await fetchJsonCached(`https://api.chess.com/pub/player/${username}/games/archives`, DEFAULT_TTL);
  res.status(result.status).json(result.data);
});

// Specific month games
router.get('/player/:username/games/:year/:month', async (req: Request, res: Response) => {
  const username = sanitizeUsername(String(req.params.username));
  const year = String(req.params.year).replace(/\D/g, '');
  const month = String(req.params.month).replace(/\D/g, '').padStart(2, '0');
  if (!username || year.length !== 4 || month.length !== 2) {
    res.status(400).json({ error: 'Invalid parameters' });
    return;
  }
  const now = new Date();
  const isCurrentMonth =
    Number(year) === now.getUTCFullYear() && Number(month) === now.getUTCMonth() + 1;
  const ttl = isCurrentMonth ? 2 * 60 * 1000 : ARCHIVE_TTL;
  const result = await fetchJsonCached(
    `https://api.chess.com/pub/player/${username}/games/${year}/${month}`,
    ttl
  );
  res.status(result.status).json(result.data);
});

// Full bundle shortcut (profile + stats + recent archive games)
router.get('/player/:username/bundle', async (req: Request, res: Response) => {
  const username = sanitizeUsername(String(req.params.username));
  if (!username) {
    res.status(400).json({ error: 'Invalid username' });
    return;
  }

  const [profileRes, statsRes, archivesRes] = await Promise.all([
    fetchJsonCached(`https://api.chess.com/pub/player/${username}`, DEFAULT_TTL),
    fetchJsonCached(`https://api.chess.com/pub/player/${username}/stats`, DEFAULT_TTL),
    fetchJsonCached(`https://api.chess.com/pub/player/${username}/games/archives`, DEFAULT_TTL),
  ]);

  if (profileRes.status !== 200) {
    res.status(profileRes.status).json(profileRes.data);
    return;
  }

  let recentGames: any[] = [];
  const archives: string[] = Array.isArray(archivesRes.data?.archives)
    ? archivesRes.data.archives
    : [];

  if (archives.length > 0) {
    const latestUrl = archives[archives.length - 1];
    if (typeof latestUrl === 'string' && latestUrl.startsWith('https://api.chess.com/pub/')) {
      const latestRes = await fetchJsonCached(latestUrl, 2 * 60 * 1000);
      if (latestRes.status === 200 && Array.isArray(latestRes.data?.games)) {
        recentGames = [...latestRes.data.games].reverse();
      }
    }
    if (recentGames.length < 25 && archives.length > 1) {
      const prevUrl = archives[archives.length - 2];
      if (typeof prevUrl === 'string' && prevUrl.startsWith('https://api.chess.com/pub/')) {
        const prevRes = await fetchJsonCached(prevUrl, ARCHIVE_TTL);
        if (prevRes.status === 200 && Array.isArray(prevRes.data?.games)) {
          recentGames = recentGames.concat([...prevRes.data.games].reverse());
        }
      }
    }
  }

  res.json({
    profile: profileRes.data,
    stats: statsRes.status === 200 ? statsRes.data : {},
    archives: archives.slice().reverse(),
    recentGames: recentGames.slice(0, 60),
  });
});

// Daily puzzle from Chess.com public API
router.get('/puzzle', async (_req: Request, res: Response) => {
  const result = await fetchJsonCached('https://api.chess.com/pub/puzzle', PUZZLE_TTL);
  res.status(result.status).json(result.data);
});

// Random daily puzzle
router.get('/puzzle/random', async (_req: Request, res: Response) => {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const up = await fetch('https://api.chess.com/pub/puzzle/random', {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!up.ok) {
      res.status(up.status).json({ error: `Upstream HTTP ${up.status}` });
      return;
    }
    const data = await up.json();
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Failed to fetch random puzzle' });
  }
});

// Country metadata cache
router.get('/country/:code', async (req: Request, res: Response) => {
  const code = String(req.params.code).toUpperCase().replace(/[^A-Z]/g, '');
  if (code.length !== 2) {
    res.status(400).json({ error: 'Invalid country code' });
    return;
  }
  const result = await fetchJsonCached(`https://api.chess.com/pub/country/${code}`, ARCHIVE_TTL * 24);
  res.status(result.status).json(result.data);
});

export default router;
