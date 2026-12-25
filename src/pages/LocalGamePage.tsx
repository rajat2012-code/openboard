import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chess } from 'chess.js';
import { FlipVertical2, RotateCcw, RefreshCw, SearchCheck, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ChessBoard } from '../components/board/ChessBoard';
import { PlayerBar } from '../components/board/PlayerBar';
import { soundEngine } from '../services/sound';
import { PieceColor } from '../types';

export const LocalGamePage: React.FC = () => {
  const navigate = useNavigate();
  const { settings, updateSettings, savePlayedGame } = useApp();
  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(chessRef.current.fen());
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [moves, setMoves] = useState<{ san: string; from: string; to: string }[]>([]);
  const [result, setResult] = useState<string | null>(null);

  const handleMove = (m: { from: string; to: string; promotion?: string }) => {
    const c = chessRef.current;
    if (c.isGameOver()) return false;
    try {
      const mv = c.move({ from: m.from as any, to: m.to as any, promotion: (m.promotion || 'q') as any });
      if (!mv) return false;
      setFen(c.fen());
      setMoves((prev) => [...prev, { san: mv.san, from: mv.from, to: mv.to }]);
      if (c.inCheck()) soundEngine.play('check');
      else if (mv.captured) soundEngine.play('capture');
      else soundEngine.play('move');
      if (settings.flipOnTurnLocal) setOrientation(c.turn());
      if (c.isGameOver()) {
        const res = c.isCheckmate() ? (c.turn() === 'w' ? '0-1' : '1-0') : '1/2-1/2';
        setResult(res);
        soundEngine.play('game-end');
        savePlayedGame({
          id: `local_${Date.now()}`,
          source: 'local',
          date: Date.now(),
          whiteName: 'White (Local)',
          blackName: 'Black (Local)',
          result: res,
          timeControl: 'Pass & Play',
          pgn: c.pgn(),
          movesCount: c.history().length,
        });
      }
      return true;
    } catch {
      return false;
    }
  };

  const reset = () => {
    chessRef.current = new Chess();
    setFen(chessRef.current.fen());
    setMoves([]);
    setResult(null);
    setOrientation('w');
  };

  const last = moves[moves.length - 1] || null;
  const pairs = [];
  for (let i = 0; i < moves.length; i += 2) pairs.push({ n: Math.floor(i / 2) + 1, w: moves[i], b: moves[i + 1] });

  return (
    <div className="max-w-7xl mx-auto p-3 sm:p-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 max-w-[660px] mx-auto w-full space-y-1">
          <PlayerBar name={orientation === 'w' ? 'Black' : 'White'} color={orientation === 'w' ? 'b' : 'w'} fen={fen} pieceSet={settings.pieceSet} isTurn={!result && chessRef.current.turn() !== orientation} />
          <ChessBoard fen={fen} orientation={orientation} settings={settings} interactive={!result} allowedColor="both" lastMove={last} onMove={handleMove} />
          <PlayerBar name={orientation === 'w' ? 'White' : 'Black'} color={orientation} fen={fen} pieceSet={settings.pieceSet} isTurn={!result && chessRef.current.turn() === orientation} />
        </div>
        <div className="lg:col-span-4 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl shadow-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-black text-lg flex items-center gap-2"><Users className="w-5 h-5 text-[#81b64c]" /> Pass & Play</h2>
            <label className="text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[var(--text-secondary)]">
              <input type="checkbox" checked={settings.flipOnTurnLocal} onChange={(e) => updateSettings({ flipOnTurnLocal: e.target.checked })} className="accent-[#81b64c]" />
              Auto-flip
            </label>
          </div>
          {result && (
            <div className="p-3 rounded-xl bg-[#81b64c]/20 border border-[#81b64c]/40 font-extrabold text-sm text-center">
              Game Over — {result}
            </div>
          )}
          <div className="h-72 overflow-y-auto font-mono text-xs bg-[var(--bg-panel)] rounded-xl p-3 space-y-0.5">
            {pairs.length === 0 ? <div className="text-center text-[var(--text-muted)] py-12">Start playing!</div> : pairs.map((p) => (
              <div key={p.n} className="grid grid-cols-12 py-0.5"><span className="col-span-2 text-[var(--text-muted)]">{p.n}.</span><span className="col-span-5 font-bold">{p.w?.san}</span><span className="col-span-5 font-bold">{p.b?.san || ''}</span></div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button onClick={() => { chessRef.current.undo(); setFen(chessRef.current.fen()); setMoves((m) => m.slice(0, -1)); setResult(null); }} className="btn-cb-secondary py-2.5 text-xs flex flex-col items-center gap-1"><RotateCcw className="w-4 h-4" /> Undo</button>
            <button onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))} className="btn-cb-secondary py-2.5 text-xs flex flex-col items-center gap-1"><FlipVertical2 className="w-4 h-4" /> Flip</button>
            <button onClick={reset} className="btn-cb-secondary py-2.5 text-xs flex flex-col items-center gap-1"><RefreshCw className="w-4 h-4" /> Reset</button>
          </div>
          {moves.length >= 2 && (
            <button onClick={() => navigate('/review', { state: { pgn: chessRef.current.pgn(), whiteName: 'White', blackName: 'Black' } })} className="w-full btn-cb-green py-2.5 text-xs flex items-center justify-center gap-1.5">
              <SearchCheck className="w-4 h-4" /> Review Game Free
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
