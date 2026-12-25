import React from 'react';
import { Trophy, CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((t) => {
        const icon =
          t.type === 'trophy' ? (
            <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
          ) : t.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-[#81b64c] shrink-0" />
          ) : t.type === 'warning' ? (
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          ) : (
            <Info className="w-5 h-5 text-sky-400 shrink-0" />
          );

        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl border animate-fade-in bg-[var(--bg-surface)] text-[var(--text-primary)] ${
              t.type === 'trophy' ? 'border-amber-400/50' : 'border-white/15'
            }`}
          >
            {icon}
            <span className="text-sm font-bold flex-1">{t.message}</span>
            <button
              onClick={() => dismissToast(t.id)}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
