import React from 'react';
import { Settings, Palette, Volume2, Download, Upload, Trash2, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ARROW_COLORS, BOARD_THEMES, PIECE_SETS, SOUND_PACKS } from '../data/themes';
import { ChessBoard } from '../components/board/ChessBoard';
import { ChessPiece } from '../components/board/ChessPiece';
import { soundEngine } from '../services/sound';
import { clearAllData, exportAllData, importAllData } from '../services/storage';
import { UIThemeId } from '../types';

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings, playerDisplayName, setPlayerDisplayName, notify } = useApp();

  const handleExport = async () => {
    const json = await exportAllData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `openboard-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup exported!', 'success');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await importAllData(String(reader.result || ''));
        notify('Backup imported! Reloading…', 'success');
        setTimeout(() => window.location.reload(), 700);
      } catch {
        notify('Invalid backup file.', 'warning');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black flex items-center gap-3">
            <Settings className="w-8 h-8 text-[#81b64c]" /> Settings & Themes
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#81b64c]" /> Every single board theme, piece set, and sound pack is unlocked free!
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Player Display Name */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-3">
            <h2 className="font-extrabold text-base">Display Name (for Challenge Links & Games)</h2>
            <input
              value={playerDisplayName === 'You' ? '' : playerDisplayName}
              onChange={(e) => setPlayerDisplayName(e.target.value)}
              placeholder="Your display name (optional)"
              className="w-full max-w-sm px-3.5 py-2.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-color)] text-sm"
            />
          </section>

          {/* UI Theme */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-3">
            <h2 className="font-extrabold text-base flex items-center gap-2"><Palette className="w-4 h-4 text-[#81b64c]" /> Interface Theme</h2>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'dark', label: 'Classic Dark' },
                { id: 'midnight', label: 'Midnight Blue' },
                { id: 'light', label: 'Light' },
              ] as { id: UIThemeId; label: string }[]).map((u) => (
                <button
                  key={u.id}
                  onClick={() => updateSettings({ uiTheme: u.id })}
                  className={`py-2.5 rounded-xl border text-xs font-extrabold ${
                    settings.uiTheme === u.id ? 'bg-[#81b64c]/20 border-[#81b64c]' : 'bg-[var(--bg-card)] border-[var(--border-color)]'
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </section>

          {/* Board Themes (14) */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-3">
            <h2 className="font-extrabold text-base">Board Themes ({BOARD_THEMES.length} Unlocked)</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {BOARD_THEMES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => updateSettings({ boardTheme: t.id })}
                  className={`p-2 rounded-xl border text-left transition-all ${
                    settings.boardTheme === t.id ? 'border-[#81b64c] bg-[#81b64c]/15 scale-[1.02]' : 'border-[var(--border-color)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <div className="grid grid-cols-4 grid-rows-2 h-10 rounded overflow-hidden border border-black/20">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} style={{ backgroundColor: (i + Math.floor(i / 4)) % 2 === 0 ? t.light : t.dark }} />
                    ))}
                  </div>
                  <div className="text-[11px] font-bold mt-1.5 truncate">{t.name}</div>
                </button>
              ))}
            </div>
          </section>

          {/* Piece Sets (6) */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-3">
            <h2 className="font-extrabold text-base">Piece Sets ({PIECE_SETS.length} Unlocked)</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {PIECE_SETS.map((ps) => (
                <button
                  key={ps.id}
                  onClick={() => updateSettings({ pieceSet: ps.id })}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    settings.pieceSet === ps.id ? 'border-[#81b64c] bg-[#81b64c]/15' : 'border-[var(--border-color)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <div className="flex items-center gap-1 mb-1">
                    <ChessPiece type="n" color="w" pieceSet={ps.id} className="w-8 h-8" />
                    <ChessPiece type="q" color="b" pieceSet={ps.id} className="w-8 h-8" />
                    <ChessPiece type="k" color="w" pieceSet={ps.id} className="w-8 h-8" />
                  </div>
                  <div className="font-extrabold text-xs">{ps.name}</div>
                  <div className="text-[10px] text-[var(--text-muted)] truncate">{ps.desc}</div>
                </button>
              ))}
            </div>
          </section>

          {/* Sound Packs */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-base flex items-center gap-2"><Volume2 className="w-4 h-4 text-[#81b64c]" /> Sound Effects</h2>
              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input type="checkbox" checked={settings.soundEnabled} onChange={(e) => updateSettings({ soundEnabled: e.target.checked })} className="accent-[#81b64c] w-4 h-4" />
                Enabled
              </label>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-[var(--text-muted)]">Volume</span>
              <input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => updateSettings({ volume: Number(e.target.value) })} className="flex-1 accent-[#81b64c]" />
              <span className="text-xs font-mono font-bold w-10 text-right">{Math.round(settings.volume * 100)}%</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {SOUND_PACKS.map((sp) => (
                <button
                  key={sp.id}
                  onClick={() => {
                    updateSettings({ soundPack: sp.id });
                    soundEngine.configure({ pack: sp.id, enabled: true, volume: settings.volume });
                    soundEngine.play('capture');
                  }}
                  className={`p-2.5 rounded-xl border text-left ${
                    settings.soundPack === sp.id ? 'border-[#81b64c] bg-[#81b64c]/15' : 'border-[var(--border-color)] bg-[var(--bg-card)]'
                  }`}
                >
                  <div className="font-extrabold text-xs">{sp.name}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{sp.desc}</div>
                </button>
              ))}
            </div>
          </section>

          {/* Gameplay & Board Preferences */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-4">
            <h2 className="font-extrabold text-base">Gameplay & Display</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
              {[
                { key: 'highlightLegalMoves', label: 'Show legal move dots' },
                { key: 'highlightLastMove', label: 'Highlight last move' },
                { key: 'enablePremoves', label: 'Enable premoves' },
                { key: 'autoQueen', label: 'Always promote to Queen' },
                { key: 'confirmResign', label: 'Confirm before resigning' },
                { key: 'showEvalBar', label: 'Show live Eval Bar' },
                { key: 'showMoveBadges', label: 'Show move classification badges' },
                { key: 'lowTimeWarning', label: 'Low-time red pulse alert' },
              ].map((item) => (
                <label key={item.key} className="flex items-center gap-2.5 cursor-pointer p-2 rounded-lg bg-[var(--bg-card)]">
                  <input
                    type="checkbox"
                    checked={(settings as any)[item.key]}
                    onChange={(e) => updateSettings({ [item.key]: e.target.checked } as any)}
                    className="accent-[#81b64c] w-4 h-4"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap gap-6 pt-2 text-xs font-bold">
              <div className="space-y-1.5">
                <div className="text-[var(--text-muted)]">Coordinates</div>
                <select
                  value={settings.coordinates}
                  onChange={(e) => updateSettings({ coordinates: e.target.value as any })}
                  className="bg-[var(--bg-panel)] border border-[var(--border-color)] rounded-lg px-3 py-1.5"
                >
                  <option value="inside">Inside squares</option>
                  <option value="outside">Outside border</option>
                  <option value="none">Hidden</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <div className="text-[var(--text-muted)]">Move Method</div>
                <select
                  value={settings.moveMethod}
                  onChange={(e) => updateSettings({ moveMethod: e.target.value as any })}
                  className="bg-[var(--bg-panel)] border border-[var(--border-color)] rounded-lg px-3 py-1.5"
                >
                  <option value="both">Drag & Click</option>
                  <option value="drag">Drag only</option>
                  <option value="click">Click only</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <div className="text-[var(--text-muted)]">Default Arrow Color</div>
                <div className="flex gap-1.5">
                  {ARROW_COLORS.map((c) => (
                    <button
                      key={c.value}
                      onClick={() => updateSettings({ arrowColor: c.value })}
                      className={`w-7 h-7 rounded-full border-2 ${settings.arrowColor === c.value ? 'border-white scale-110' : 'border-transparent'}`}
                      style={{ backgroundColor: c.value }}
                      title={c.name}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Backup */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-3">
            <h2 className="font-extrabold text-base">Local Data & Backup</h2>
            <div className="flex flex-wrap gap-2.5">
              <button onClick={handleExport} className="btn-cb-secondary px-4 py-2.5 text-xs flex items-center gap-1.5">
                <Download className="w-4 h-4" /> Export JSON Backup
              </button>
              <label className="btn-cb-secondary px-4 py-2.5 text-xs flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4" /> Import Backup
                <input type="file" accept=".json" className="hidden" onChange={handleImport} />
              </label>
              <button
                onClick={async () => {
                  if (window.confirm('Clear all local OpenBoard games, reviews, trophies & settings?')) {
                    await clearAllData();
                    window.location.reload();
                  }
                }}
                className="btn-cb-secondary px-4 py-2.5 text-xs text-red-400 flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" /> Reset All Data
              </button>
            </div>
          </section>
        </div>

        {/* Live Board Preview */}
        <div className="lg:col-span-4 lg:sticky lg:top-6 space-y-2">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
            Live Preview
          </div>
          <ChessBoard
            fen="r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4"
            settings={settings}
            interactive={false}
            lastMove={{ from: 'f8', to: 'c5' }}
            moveBadge={{ square: 'c5', classification: 'brilliant' }}
            arrows={[{ from: 'c4', to: 'f7', color: settings.arrowColor }]}
          />
          <p className="text-[11px] text-[var(--text-muted)] text-center">
            Tip: Right-click drag anywhere on the board to draw arrows!
          </p>
        </div>
      </div>
    </div>
  );
};
