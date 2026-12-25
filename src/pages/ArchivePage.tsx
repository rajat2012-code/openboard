import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, Search, SearchCheck, Trash2, Download, Loader2, Link2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { dbDeleteGame } from '../services/storage';
import { fetchChessComMonthGames } from '../services/chesscomApi';
import { ChessComGame } from '../types';

export const ArchivePage: React.FC = () => {
  const navigate = useNavigate();
  const { connectedAccount, savedGames, refreshSavedGames, setConnectModalOpen, notify } = useApp();
  const [source, setSource] = useState<'chesscom' | 'local'>(connectedAccount ? 'chesscom' : 'local');
  const [query, setQuery] = useState('');
  const [extraGames, setExtraGames] = useState<ChessComGame[] | null>(null);
  const [loadingMonth, setLoadingMonth] = useState(false);

  const chessComList = extraGames || connectedAccount?.recentGames || [];

  const filteredChessCom = chessComList.filter((g) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return g.white.username.toLowerCase().includes(q) || g.black.username.toLowerCase().includes(q);
  });

  const filteredLocal = savedGames.filter((g) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return g.whiteName.toLowerCase().includes(q) || g.blackName.toLowerCase().includes(q);
  });

  const loadArchiveMonth = async (archiveUrl: string) => {
    if (!connectedAccount) return;
    const parts = archiveUrl.split('/');
    const month = parts[parts.length - 1];
    const year = parts[parts.length - 2];
    setLoadingMonth(true);
    try {
      const games = await fetchChessComMonthGames(connectedAccount.username, year, month);
      setExtraGames(games);
      notify(`Loaded ${games.length} games from ${year}-${month}.`, 'success');
    } catch (e: any) {
      notify(e?.message || 'Could not load month.', 'warning');
    } finally {
      setLoadingMonth(false);
    }
  };

  const downloadPgn = (pgn: string, name: string) => {
    const blob = new Blob([pgn], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black flex items-center gap-3">
          <Archive className="w-8 h-8 text-[#81b64c]" /> Game Archive
        </h1>
        <div className="flex gap-2">
          <button
            onClick={() => setSource('chesscom')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold border ${
              source === 'chesscom' ? 'bg-[#81b64c] border-[#81b64c] text-white' : 'bg-[var(--bg-surface)] border-[var(--border-color)]'
            }`}
          >
            Chess.com Games ({chessComList.length})
          </button>
          <button
            onClick={() => setSource('local')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold border ${
              source === 'local' ? 'bg-[#81b64c] border-[#81b64c] text-white' : 'bg-[var(--bg-surface)] border-[var(--border-color)]'
            }`}
          >
            OpenBoard Played ({savedGames.length})
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by player name…"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] text-sm focus:outline-none focus:ring-2 focus:ring-[#81b64c]"
          />
        </div>
        {source === 'chesscom' && connectedAccount && connectedAccount.archives.length > 0 && (
          <select
            onChange={(e) => e.target.value && loadArchiveMonth(e.target.value)}
            defaultValue=""
            className="px-3 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] text-xs font-bold"
          >
            <option value="">Browse Month…</option>
            {connectedAccount.archives.slice(0, 24).map((url) => {
              const p = url.split('/');
              return (
                <option key={url} value={url}>
                  {p[p.length - 2]}-{p[p.length - 1]}
                </option>
              );
            })}
          </select>
        )}
        {loadingMonth && <Loader2 className="w-5 h-5 animate-spin text-[#81b64c]" />}
      </div>

      {source === 'chesscom' ? (
        !connectedAccount ? (
          <div className="bg-[var(--bg-surface)] border border-dashed border-[var(--border-color)] rounded-2xl p-12 text-center space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">Connect a Chess.com username to browse & review your full game history free.</p>
            <button onClick={() => setConnectModalOpen(true)} className="btn-cb-green px-6 py-3 text-sm inline-flex items-center gap-2">
              <Link2 className="w-4 h-4" /> Connect Chess.com Username
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredChessCom.map((g, idx) => (
              <div key={g.url || idx} className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-bold flex-wrap">
                    <span className="px-1.5 py-0.5 rounded bg-[var(--bg-panel)] text-[10px] uppercase font-extrabold text-[#81b64c]">
                      {g.time_class}
                    </span>
                    <span>{g.white.username} ({g.white.rating})</span>
                    <span className="text-[var(--text-muted)]">vs</span>
                    <span>{g.black.username} ({g.black.rating})</span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-0.5">
                    {new Date(g.end_time * 1000).toLocaleString()} • {g.white.result === 'win' ? '1-0' : g.black.result === 'win' ? '0-1' : '1/2-1/2'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {g.pgn && (
                    <button
                      onClick={() => downloadPgn(g.pgn!, `${g.white.username}_vs_${g.black.username}`)}
                      className="btn-cb-secondary p-2"
                      title="Download PGN"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    disabled={!g.pgn}
                    onClick={() =>
                      g.pgn &&
                      navigate('/review', {
                        state: {
                          pgn: g.pgn,
                          whiteName: g.white.username,
                          blackName: g.black.username,
                          whiteRating: g.white.rating,
                          blackRating: g.black.rating,
                        },
                      })
                    }
                    className="btn-cb-green px-3.5 py-2 text-xs flex items-center gap-1.5"
                  >
                    <SearchCheck className="w-4 h-4" /> Review Free
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-2">
          {filteredLocal.length === 0 ? (
            <div className="bg-[var(--bg-surface)] border border-dashed border-[var(--border-color)] rounded-2xl p-12 text-center text-sm text-[var(--text-muted)]">
              No locally played games saved yet.
            </div>
          ) : (
            filteredLocal.map((g) => (
              <div key={g.id} className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-sm">{g.whiteName} vs {g.blackName}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {g.source} • {g.result} • {g.timeControl} • {new Date(g.date).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => downloadPgn(g.pgn, g.id)} className="btn-cb-secondary p-2" title="Download PGN">
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    onClick={async () => {
                      await dbDeleteGame(g.id);
                      await refreshSavedGames();
                    }}
                    className="btn-cb-secondary p-2 hover:text-red-400"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() =>
                      navigate('/review', {
                        state: { pgn: g.pgn, whiteName: g.whiteName, blackName: g.blackName, result: g.result },
                      })
                    }
                    className="btn-cb-green px-3.5 py-2 text-xs flex items-center gap-1.5"
                  >
                    <SearchCheck className="w-4 h-4" /> Review Free
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
