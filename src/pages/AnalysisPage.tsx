import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chess } from 'chess.js';
import {
  Cpu,
  FlipVertical2,
  RotateCcw,
  Trash2,
  Copy,
  Check,
  SearchCheck,
  LayoutGrid,
  BookOpen,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ChessBoard } from '../components/board/ChessBoard';
import { EvalBar } from '../components/board/EvalBar';
import { ChessPiece } from '../components/board/ChessPiece';
import { enginePool, formatEvalScore } from '../engine/stockfishWorker';
import { lookupOpeningByFen, getOpenings } from '../data/openings';
import { soundEngine } from '../services/sound';
import { Arrow, EngineLine, PieceColor, PieceType } from '../types';

export const AnalysisPage: React.FC = () => {
  const navigate = useNavigate();
  const { settings, notify } = useApp();

  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(chessRef.current.fen());
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [multipv, setMultipv] = useState(3);
  const [lines, setLines] = useState<EngineLine[]>([]);
  const [analyzing, setAnalyzing] = useState(true);
  const [engineOn, setEngineOn] = useState(true);
  const [fenInput, setFenInput] = useState('');
  const [tab, setTab] = useState<'engine' | 'editor' | 'openings'>('engine');
  const [copied, setCopied] = useState(false);

  // Board Editor state
  const [editorBrush, setEditorBrush] = useState<{ type: PieceType; color: PieceColor } | 'erase'>({
    type: 'q',
    color: 'w',
  });
  const [editorTurn, setEditorTurn] = useState<PieceColor>('w');

  const opening = useMemo(() => lookupOpeningByFen(fen), [fen]);
  const allOpenings = useMemo(() => getOpenings(), []);

  useEffect(() => {
    setFenInput(fen);
    if (!engineOn) return;
    let active = true;
    setAnalyzing(true);
    enginePool.analysis
      .analyze({
        fen,
        depth: 13,
        multipv,
        onUpdate: (live) => {
          if (active) setLines(live);
        },
      })
      .then((res) => {
        if (active) {
          setLines(res.lines);
          setAnalyzing(false);
        }
      });
    return () => {
      active = false;
    };
  }, [fen, multipv, engineOn]);

  const handleMove = (m: { from: string; to: string; promotion?: string }) => {
    try {
      const mv = chessRef.current.move({
        from: m.from as any,
        to: m.to as any,
        promotion: (m.promotion || 'q') as any,
      });
      if (!mv) return false;
      setFen(chessRef.current.fen());
      soundEngine.play(mv.captured ? 'capture' : 'move');
      return true;
    } catch {
      return false;
    }
  };

  const handleEditorSquareClick = (sq: string) => {
    if (tab !== 'editor') return;
    try {
      const c = new Chess(fen);
      c.remove(sq as any);
      if (editorBrush !== 'erase') {
        c.put(editorBrush, sq as any);
      }
      const nextFenParts = c.fen().split(' ');
      nextFenParts[1] = editorTurn;
      const nextFen = nextFenParts.join(' ');
      chessRef.current = new Chess(nextFen);
      setFen(nextFen);
    } catch {
      // Allow invalid positions briefly by editing FEN string directly
      const c = new Chess();
      try {
        c.load(fen, { skipValidation: true } as any);
        c.remove(sq as any);
        if (editorBrush !== 'erase') c.put(editorBrush, sq as any);
        setFen(c.fen());
      } catch {}
    }
  };

  const loadFen = () => {
    try {
      const c = new Chess(fenInput.trim());
      chessRef.current = c;
      setFen(c.fen());
      notify('FEN loaded!', 'success');
    } catch {
      notify('Invalid FEN string.', 'warning');
    }
  };

  const pvArrows: Arrow[] = useMemo(() => {
    if (!engineOn || tab === 'editor') return [];
    const colors = ['#81b64c', '#3b82f6', '#f59e0b'];
    return lines.slice(0, 3).map((l, i) => ({
      from: l.pv[0]?.slice(0, 2) || '',
      to: l.pv[0]?.slice(2, 4) || '',
      color: colors[i] || '#81b64c',
    })).filter((a) => a.from && a.to);
  }, [lines, engineOn, tab]);

  return (
    <div className="max-w-7xl mx-auto p-3 sm:p-5 lg:p-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 flex items-stretch gap-2 max-w-[660px] mx-auto w-full">
          <EvalBar score={lines[0]?.score || { type: 'cp', value: 0 }} orientation={orientation} />
          <div className="flex-1 min-w-0">
            <ChessBoard
              fen={fen}
              orientation={orientation}
              settings={settings}
              interactive={tab !== 'editor'}
              allowedColor="both"
              arrows={pvArrows}
              onMove={handleMove}
              onSquareClick={tab === 'editor' ? handleEditorSquareClick : undefined}
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl shadow-xl overflow-hidden flex flex-col h-[640px]">
          <div className="grid grid-cols-3 bg-[var(--bg-panel)] border-b border-[var(--border-color)] text-xs font-extrabold">
            {[
              { id: 'engine', label: 'Engine', icon: Cpu },
              { id: 'editor', label: 'Setup', icon: LayoutGrid },
              { id: 'openings', label: 'Openings', icon: BookOpen },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id as any)}
                className={`py-3 flex items-center justify-center gap-1.5 border-b-2 ${
                  tab === id ? 'border-[#81b64c] text-[#81b64c] bg-[var(--bg-surface)]' : 'border-transparent text-[var(--text-muted)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {opening && (
              <div className="px-3 py-2 rounded-lg bg-[#a88865]/20 border border-[#a88865]/40 text-xs font-bold">
                {opening.eco} — {opening.name}
              </div>
            )}

            {tab === 'engine' && (
              <>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={engineOn}
                      onChange={(e) => setEngineOn(e.target.checked)}
                      className="accent-[#81b64c] w-4 h-4"
                    />
                    Stockfish {analyzing ? '(thinking…)' : `depth ${lines[0]?.depth || 13}`}
                  </label>
                  <select
                    value={multipv}
                    onChange={(e) => setMultipv(Number(e.target.value))}
                    className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded px-2 py-1 text-xs font-bold"
                  >
                    <option value={1}>1 Line</option>
                    <option value={2}>2 Lines</option>
                    <option value={3}>3 Lines</option>
                    <option value={4}>4 Lines</option>
                  </select>
                </div>

                <div className="space-y-2">
                  {lines.map((line) => (
                    <div
                      key={line.multipv}
                      className="p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] flex items-start gap-2.5 text-xs"
                    >
                      <span className="px-2 py-1 rounded bg-[var(--bg-panel)] font-mono font-black min-w-[46px] text-center">
                        {formatEvalScore(line.score)}
                      </span>
                      <span className="font-mono text-[var(--text-secondary)] leading-relaxed break-words">
                        {line.pv.slice(0, 8).join(' ')}
                      </span>
                    </div>
                  ))}
                </div>

                {/* FEN loader */}
                <div className="pt-2 space-y-2 border-t border-[var(--border-color)]">
                  <div className="text-[11px] font-bold uppercase text-[var(--text-muted)]">FEN Position</div>
                  <div className="flex gap-1.5">
                    <input
                      value={fenInput}
                      onChange={(e) => setFenInput(e.target.value)}
                      className="flex-1 px-2.5 py-2 rounded-lg text-[11px] font-mono bg-[var(--bg-panel)] border border-[var(--border-color)]"
                    />
                    <button onClick={loadFen} className="btn-cb-secondary px-3 text-xs">
                      Load
                    </button>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(fen);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1200);
                      }}
                      className="btn-cb-secondary px-2.5"
                      title="Copy FEN"
                    >
                      {copied ? <Check className="w-4 h-4 text-[#81b64c]" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            {tab === 'editor' && (
              <div className="space-y-4">
                <p className="text-xs text-[var(--text-muted)]">
                  Select a piece below and click any square on the board to build a custom position!
                </p>
                {(['w', 'b'] as PieceColor[]).map((c) => (
                  <div key={c} className="grid grid-cols-6 gap-1.5">
                    {(['k', 'q', 'r', 'b', 'n', 'p'] as PieceType[]).map((t) => {
                      const active = editorBrush !== 'erase' && editorBrush.color === c && editorBrush.type === t;
                      return (
                        <button
                          key={t}
                          onClick={() => setEditorBrush({ color: c, type: t })}
                          className={`p-1.5 rounded-lg border flex items-center justify-center ${
                            active ? 'bg-[#81b64c]/30 border-[#81b64c]' : 'bg-[var(--bg-card)] border-[var(--border-color)]'
                          }`}
                        >
                          <ChessPiece type={t} color={c} pieceSet={settings.pieceSet === 'blindfold' ? 'staunton' : settings.pieceSet} className="w-8 h-8" />
                        </button>
                      );
                    })}
                  </div>
                ))}
                <div className="flex gap-2">
                  <button
                    onClick={() => setEditorBrush('erase')}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1.5 ${
                      editorBrush === 'erase' ? 'bg-red-500/20 border-red-400 text-red-300' : 'bg-[var(--bg-card)] border-[var(--border-color)]'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Erase Square
                  </button>
                  <button
                    onClick={() => {
                      const empty = `8/8/8/8/8/8/8/8 ${editorTurn} - - 0 1`;
                      setFen(empty);
                    }}
                    className="btn-cb-secondary px-4 py-2 text-xs"
                  >
                    Clear Board
                  </button>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span className="text-[var(--text-muted)]">Side to move:</span>
                  {(['w', 'b'] as PieceColor[]).map((t) => (
                    <button
                      key={t}
                      onClick={() => setEditorTurn(t)}
                      className={`px-3 py-1.5 rounded-lg border ${
                        editorTurn === t ? 'bg-[#81b64c]/20 border-[#81b64c]' : 'bg-[var(--bg-card)] border-[var(--border-color)]'
                      }`}
                    >
                      {t === 'w' ? 'White' : 'Black'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === 'openings' && (
              <div className="space-y-1.5">
                {allOpenings.map((op) => (
                  <button
                    key={`${op.eco}-${op.name}`}
                    onClick={() => {
                      chessRef.current = new Chess(op.fen);
                      setFen(op.fen);
                    }}
                    className="w-full p-2.5 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold truncate">{op.name}</span>
                      <span className="text-[10px] font-mono font-bold text-[#81b64c]">{op.eco}</span>
                    </div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5 truncate">
                      {op.moves.join(' ')}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-2.5 border-t border-[var(--border-color)] bg-[var(--bg-panel)] grid grid-cols-4 gap-1.5">
            <button onClick={() => { chessRef.current.undo(); setFen(chessRef.current.fen()); }} className="btn-cb-secondary py-2 text-[11px] flex flex-col items-center gap-0.5"><RotateCcw className="w-3.5 h-3.5" /> Undo</button>
            <button onClick={() => { chessRef.current = new Chess(); setFen(chessRef.current.fen()); }} className="btn-cb-secondary py-2 text-[11px] flex flex-col items-center gap-0.5"><Trash2 className="w-3.5 h-3.5" /> Reset</button>
            <button onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))} className="btn-cb-secondary py-2 text-[11px] flex flex-col items-center gap-0.5"><FlipVertical2 className="w-3.5 h-3.5" /> Flip</button>
            <button onClick={() => navigate('/review', { state: { pgn: chessRef.current.pgn() } })} className="btn-cb-green py-2 text-[11px] flex flex-col items-center gap-0.5"><SearchCheck className="w-3.5 h-3.5" /> Review</button>
          </div>
        </div>
      </div>
    </div>
  );
};
