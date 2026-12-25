import React, { useState } from 'react';
import { X, Link2, Loader2, CheckCircle2, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const QUICK_PROFILES = ['Hikaru', 'MagnusCarlsen', 'GothamChess', 'DanielNaroditsky'];

export const ConnectModal: React.FC = () => {
  const { connectModalOpen, setConnectModalOpen, connectedAccount, connectUsername, disconnectAccount } =
    useApp();
  const [input, setInput] = useState(connectedAccount?.username || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!connectModalOpen) return null;

  const handleConnect = async (target?: string) => {
    const name = (target ?? input).trim();
    if (!name) return;
    setLoading(true);
    setError(null);
    try {
      await connectUsername(name);
      setConnectModalOpen(false);
    } catch (err: any) {
      setError(err?.message || 'Failed to connect username.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setConnectModalOpen(false)}
    >
      <div
        className="w-full max-w-md bg-[var(--bg-surface)] border border-white/10 rounded-2xl shadow-2xl overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-2.5">
            <Link2 className="w-5 h-5 text-[#81b64c]" />
            <h2 className="font-extrabold text-lg">Connect Chess.com Username</h2>
          </div>
          <button
            onClick={() => setConnectModalOpen(false)}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-muted)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            No password or Google sign-in needed! Enter any public <strong>Chess.com</strong> username to sync
            stats, ratings, and full game history — then run <strong>unlimited free Game Reviews</strong> on
            any match.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleConnect();
            }}
            className="space-y-3"
          >
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Chess.com Username
              </label>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="e.g. hikaru or your username"
                className="mt-1 w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#81b64c]"
                autoFocus
              />
            </div>

            {error && (
              <div className="text-xs font-semibold text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="w-full btn-cb-green py-3 text-sm flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Syncing public profile & games…
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" /> Sync Account
                </>
              )}
            </button>
          </form>

          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-muted)] mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#81b64c]" /> Quick showcase presets
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_PROFILES.map((p) => (
                <button
                  key={p}
                  disabled={loading}
                  onClick={() => {
                    setInput(p);
                    handleConnect(p);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] transition-colors"
                >
                  @{p}
                </button>
              ))}
            </div>
          </div>

          {connectedAccount && (
            <div className="pt-3 border-t border-[var(--border-color)] flex items-center justify-between">
              <span className="text-xs text-[var(--text-muted)]">
                Currently linked: <strong className="text-[var(--text-primary)]">@{connectedAccount.username}</strong>
              </span>
              <button
                onClick={() => {
                  disconnectAccount();
                  setInput('');
                }}
                className="text-xs font-bold text-red-400 hover:underline"
              >
                Disconnect
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
