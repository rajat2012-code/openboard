import React from 'react';
import { Trophy, Link2, Flame, Bot, SearchCheck, Puzzle, Award, Lock, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TROPHIES } from '../data/trophies';

export const ProfilePage: React.FC = () => {
  const { connectedAccount, progress, setConnectModalOpen } = useApp();

  const stats = connectedAccount?.stats;

  // Build 12-week activity heatmap
  const heatmapDays = Array.from({ length: 84 }, (_, idx) => {
    const d = new Date(Date.now() - (83 - idx) * 86400000);
    const key = d.toISOString().slice(0, 10);
    return { key, count: progress.activityMap[key] || 0 };
  });

  const tierColors: Record<string, string> = {
    bronze: '#cd7f32',
    silver: '#cbd5e1',
    gold: '#facc15',
    diamond: '#38bdf8',
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {connectedAccount?.profile?.avatar ? (
            <img
              src={connectedAccount.profile.avatar}
              alt={connectedAccount.username}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-[#81b64c]"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-[#81b64c]/20 text-[#81b64c] flex items-center justify-center font-black text-2xl">
              {(connectedAccount?.username || 'O').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="text-2xl sm:text-3xl font-black flex items-center gap-2">
              {connectedAccount?.profile?.title && (
                <span className="px-2 py-0.5 text-xs rounded bg-[#812826] text-white">
                  {connectedAccount.profile.title}
                </span>
              )}
              {connectedAccount ? `@${connectedAccount.username}` : 'Your OpenBoard Profile'}
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {connectedAccount
                ? `Synced from Chess.com • ${connectedAccount.recentGames.length} recent games cached`
                : 'Connect a Chess.com username to display live official stats & ratings.'}
            </p>
          </div>
        </div>
        <button onClick={() => setConnectModalOpen(true)} className="btn-cb-green px-5 py-2.5 text-sm flex items-center gap-2">
          <Link2 className="w-4 h-4" />
          {connectedAccount ? 'Change Username' : 'Connect Chess.com'}
        </button>
      </div>

      {/* Chess.com Ratings */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Rapid', block: stats.chess_rapid },
            { label: 'Blitz', block: stats.chess_blitz },
            { label: 'Bullet', block: stats.chess_bullet },
            { label: 'Daily', block: stats.chess_daily },
          ].map(({ label, block }) => (
            <div key={label} className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-4 shadow">
              <div className="text-xs font-extrabold uppercase text-[var(--text-muted)]">{label}</div>
              <div className="text-3xl font-black text-[#81b64c] mt-1">{block?.last?.rating || '—'}</div>
              {block?.best?.rating && (
                <div className="text-[11px] font-semibold text-[var(--text-muted)] mt-0.5">
                  Peak: {block.best.rating}
                </div>
              )}
              {block?.record && (
                <div className="text-[11px] font-bold mt-2 text-[var(--text-secondary)]">
                  {block.record.win}W / {block.record.draw}D / {block.record.loss}L
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Local OpenBoard Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { icon: Flame, label: 'Daily Streak', val: `${progress.dailyStreak}d`, color: '#f97316' },
          { icon: SearchCheck, label: 'Free Reviews', val: progress.reviewsRun, color: '#1baca6' },
          { icon: Bot, label: 'Bots Beaten', val: progress.botsDefeated.length, color: '#81b64c' },
          { icon: Puzzle, label: 'Puzzle Rating', val: progress.puzzleRating, color: '#f59e0b' },
          { icon: Award, label: 'Trophies', val: `${progress.unlockedTrophies.length}/${TROPHIES.length}`, color: '#eab308' },
        ].map(({ icon: Icon, label, val, color }) => (
          <div key={label} className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl p-4 flex items-center gap-3 shadow">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${color}22`, color }}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">{label}</div>
              <div className="text-xl font-black">{val}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Activity Heatmap */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-3">
        <h2 className="font-extrabold text-base">Activity Heatmap (Last 12 Weeks)</h2>
        <div className="grid grid-cols-12 sm:grid-cols-[repeat(28,minmax(0,1fr))] gap-1">
          {heatmapDays.map((d) => {
            const bg =
              d.count === 0
                ? 'var(--bg-card)'
                : d.count <= 2
                ? '#4c6e34'
                : d.count <= 5
                ? '#6c9c43'
                : '#81b64c';
            return (
              <div
                key={d.key}
                title={`${d.key}: ${d.count} actions`}
                className="aspect-square rounded-[3px] border border-white/5"
                style={{ backgroundColor: bg }}
              />
            );
          })}
        </div>
      </div>

      {/* Trophies Case */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-6 shadow space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-black text-xl flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-400" /> Trophies & Awards Case
          </h2>
          <span className="text-xs font-extrabold text-[#81b64c]">
            {progress.unlockedTrophies.length} of {TROPHIES.length} Unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {TROPHIES.map((t) => {
            const unlocked = progress.unlockedTrophies.includes(t.id);
            return (
              <div
                key={t.id}
                className={`p-4 rounded-xl border transition-all flex items-start gap-3 ${
                  unlocked
                    ? 'bg-[var(--bg-card)] border-white/15 shadow-md'
                    : 'bg-[var(--bg-panel)] border-[var(--border-color)] opacity-55'
                }`}
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                  style={{
                    backgroundColor: unlocked ? `${t.color}25` : 'transparent',
                    borderColor: unlocked ? tierColors[t.tier] : 'rgba(255,255,255,0.1)',
                    color: unlocked ? t.color : '#888',
                  }}
                >
                  {unlocked ? <CheckCircle2 className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <div className="font-extrabold text-xs truncate">{t.name}</div>
                  <div className="text-[11px] text-[var(--text-muted)] leading-snug mt-0.5">{t.description}</div>
                  <div className="text-[9px] font-black uppercase mt-1.5 tracking-wider" style={{ color: tierColors[t.tier] }}>
                    {t.tier} • {t.category}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
