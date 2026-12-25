import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bot,
  SearchCheck,
  Puzzle,
  Share2,
  GraduationCap,
  Trophy,
  Flame,
  Sparkles,
  Link2,
  Zap,
  Clock,
  ChevronRight,
  Microscope,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ChessBoard } from '../components/board/ChessBoard';
import { BotAvatar } from '../components/bots/BotAvatar';
import { BOTS } from '../data/bots';
import { TROPHIES } from '../data/trophies';

export const HomePage: React.FC = () => {
  const { settings, progress, connectedAccount, savedGames, setConnectModalOpen } = useApp();
  const navigate = useNavigate();

  const coachElena = BOTS[0];
  const recentChessCom = connectedAccount?.recentGames?.slice(0, 5) || [];
  const rapidRating = connectedAccount?.stats?.chess_rapid?.last?.rating;
  const blitzRating = connectedAccount?.stats?.chess_blitz?.last?.rating;
  const bulletRating = connectedAccount?.stats?.chess_bullet?.last?.rating;

  const openReviewWithPgn = (pgn: string, white: string, black: string, wR?: number, bR?: number) => {
    navigate('/review', { state: { pgn, whiteName: white, blackName: black, whiteRating: wR, blackRating: bR } });
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
      {/* Hero Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 sm:p-7 shadow-xl">
        <div className="lg:col-span-5 flex justify-center">
          <div className="w-full max-w-[360px]">
            <ChessBoard
              fen="r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3"
              settings={settings}
              interactive={false}
              lastMove={{ from: 'f1', to: 'c4' }}
              moveBadge={{ square: 'c4', classification: 'best' }}
              arrows={[{ from: 'c4', to: 'f7', color: '#81b64c' }]}
            />
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#81b64c]/15 text-[#81b64c] text-xs font-extrabold border border-[#81b64c]/30">
            <Sparkles className="w-3.5 h-3.5" /> Zero Paywalls • Unlimited Reviews • All Bots Unlocked
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            Play Chess Free. <br />
            <span className="text-[#81b64c]">Review Every Game.</span>
          </h1>
          <p className="text-[var(--text-secondary)] text-sm sm:text-base max-w-xl leading-relaxed">
            Connect your Chess.com username without signing in, challenge friends with a shareable link,
            play 30+ unlocked bots & live coaches, and run unlimited Stockfish Game Reviews with full move
            classifications.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
            <button
              onClick={() => navigate('/play')}
              className="btn-cb-green px-5 py-4 text-left flex items-center gap-3"
            >
              <Share2 className="w-6 h-6 shrink-0" />
              <div>
                <div className="text-base leading-none">Play a Friend</div>
                <div className="text-[11px] font-semibold opacity-90 mt-1">Shareable challenge link</div>
              </div>
            </button>
            <button
              onClick={() => navigate('/bots')}
              className="btn-cb-secondary px-5 py-4 text-left flex items-center gap-3"
            >
              <Bot className="w-6 h-6 shrink-0 text-[#81b64c]" />
              <div>
                <div className="text-base leading-none">Play Bots & Coach</div>
                <div className="text-[11px] font-semibold text-[var(--text-muted)] mt-1">
                  30+ unlocked opponents
                </div>
              </div>
            </button>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              onClick={() => navigate('/review')}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold bg-[#1baca6]/20 text-[#38d9d2] border border-[#1baca6]/35 hover:bg-[#1baca6]/30 transition-colors"
            >
              <SearchCheck className="w-4 h-4" /> Unlimited Game Review
            </button>
            <button
              onClick={() => setConnectModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold bg-[var(--bg-card)] border border-[var(--border-color)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <Link2 className="w-4 h-4 text-[#81b64c]" />
              {connectedAccount ? `Synced: @${connectedAccount.username}` : 'Connect Chess.com Username'}
            </button>
          </div>
        </div>
      </section>

      {/* Quick Feature Strip */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {[
          { to: '/puzzles', icon: Puzzle, title: 'Puzzles & Rush', sub: `Rating ${progress.puzzleRating}`, color: '#f59e0b' },
          { to: '/learn', icon: GraduationCap, title: 'Lessons & Drills', sub: `${progress.lessonsCompleted.length} completed`, color: '#a855f7' },
          { to: '/analysis', icon: Microscope, title: 'Analysis Board', sub: 'Multi-PV Stockfish', color: '#3b82f6' },
          { to: '/profile', icon: Trophy, title: 'Trophies', sub: `${progress.unlockedTrophies.length}/${TROPHIES.length} unlocked`, color: '#eab308' },
        ].map(({ to, icon: Icon, title, sub, color }) => (
          <Link
            key={to}
            to={to}
            className="bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] rounded-xl p-4 flex items-center gap-3.5 transition-colors shadow"
          >
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${color}22`, color }}
            >
              <Icon className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-sm truncate">{title}</div>
              <div className="text-xs text-[var(--text-muted)] font-semibold truncate">{sub}</div>
            </div>
          </Link>
        ))}
      </section>

      {/* Connected Profile / Stats + Recent Games */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-lg flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#81b64c]" />
              {connectedAccount ? `Recent Games — @${connectedAccount.username}` : 'Recent Games'}
            </h2>
            <Link to="/archive" className="text-xs font-bold text-[#81b64c] hover:underline flex items-center gap-0.5">
              View All <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {connectedAccount && recentChessCom.length > 0 ? (
            <div className="space-y-2">
              {recentChessCom.map((g, idx) => (
                <div
                  key={g.url || idx}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:bg-[var(--bg-hover)]/60 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm font-bold truncate">
                      <span className="px-1.5 py-0.5 rounded bg-[var(--bg-panel)] text-[10px] uppercase font-extrabold text-[#81b64c]">
                        {g.time_class}
                      </span>
                      <span className="truncate">
                        {g.white.username} ({g.white.rating}) vs {g.black.username} ({g.black.rating})
                      </span>
                    </div>
                    <div className="text-xs text-[var(--text-muted)] mt-0.5">
                      {new Date(g.end_time * 1000).toLocaleDateString()} •{' '}
                      {g.white.result === 'win'
                        ? 'White won'
                        : g.black.result === 'win'
                        ? 'Black won'
                        : 'Draw'}
                    </div>
                  </div>
                  <button
                    disabled={!g.pgn}
                    onClick={() =>
                      g.pgn &&
                      openReviewWithPgn(
                        g.pgn,
                        g.white.username,
                        g.black.username,
                        g.white.rating,
                        g.black.rating
                      )
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-extrabold bg-[#81b64c] hover:bg-[#96c95b] text-white transition-colors shrink-0"
                  >
                    Review Free
                  </button>
                </div>
              ))}
            </div>
          ) : savedGames.length > 0 ? (
            <div className="space-y-2">
              {savedGames.slice(0, 5).map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)]"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">
                      {g.whiteName} vs {g.blackName}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {g.result} • {g.timeControl} • {new Date(g.date).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      openReviewWithPgn(g.pgn, g.whiteName, g.blackName, g.whiteRating, g.blackRating)
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-extrabold bg-[#81b64c] hover:bg-[#96c95b] text-white"
                  >
                    Review Free
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center rounded-xl bg-[var(--bg-card)] border border-dashed border-[var(--border-color)] space-y-3">
              <p className="text-sm text-[var(--text-secondary)]">
                Connect your <strong>Chess.com username</strong> to pull in all your past games for instant
                unlimited reviews, or play a bot right now!
              </p>
              <button onClick={() => setConnectModalOpen(true)} className="btn-cb-green px-5 py-2.5 text-sm">
                Connect Chess.com Username
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Ratings, Coach Promo & Streak */}
        <div className="lg:col-span-4 space-y-4">
          {connectedAccount && (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-3">
              <div className="flex items-center gap-3">
                {connectedAccount.profile.avatar ? (
                  <img
                    src={connectedAccount.profile.avatar}
                    alt={connectedAccount.username}
                    className="w-12 h-12 rounded-xl object-cover border border-[#81b64c]"
                  />
                ) : null}
                <div className="min-w-0">
                  <div className="font-extrabold text-base truncate">
                    {connectedAccount.profile.title && (
                      <span className="mr-1.5 px-1.5 py-0.5 text-[10px] rounded bg-[#812826] text-white">
                        {connectedAccount.profile.title}
                      </span>
                    )}
                    @{connectedAccount.username}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">Connected via Chess.com API</div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1">
                {[
                  { label: 'Rapid', val: rapidRating },
                  { label: 'Blitz', val: blitzRating },
                  { label: 'Bullet', val: bulletRating },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="bg-[var(--bg-card)] rounded-lg p-2.5 text-center border border-[var(--border-color)]"
                  >
                    <div className="text-[10px] uppercase font-bold text-[var(--text-muted)]">{s.label}</div>
                    <div className="text-base font-black text-[#81b64c]">{s.val || '—'}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Featured Coach Match */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-3">
            <div className="flex items-center gap-3">
              <BotAvatar bot={coachElena} size="md" />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 text-[10px] font-black rounded bg-purple-600 text-white">
                    COACH
                  </span>
                  <span className="font-extrabold text-sm">{coachElena.name}</span>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">Live coaching & hints — free!</p>
              </div>
            </div>
            <button
              onClick={() => navigate(`/play/bot/${coachElena.id}?mode=coach`)}
              className="w-full btn-cb-green py-2.5 text-sm flex items-center justify-center gap-2"
            >
              <Zap className="w-4 h-4" /> Start Coach Match
            </button>
          </div>

          {/* Daily Streak */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-orange-500/20 text-orange-400 flex items-center justify-center">
                <Flame className="w-6 h-6" />
              </div>
              <div>
                <div className="font-extrabold text-lg leading-none">{progress.dailyStreak} Day Streak</div>
                <div className="text-xs text-[var(--text-muted)] mt-1">
                  {progress.gamesPlayed} games • {progress.reviewsRun} reviews
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
