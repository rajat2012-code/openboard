import React, { useMemo } from 'react';
import { Chess } from 'chess.js';
import { PieceColor, PieceSetId, PieceType } from '../../types';
import { ChessPiece } from './ChessPiece';
import { Clock, Wifi, WifiOff } from 'lucide-react';

const START_COUNTS: Record<PieceType, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
const PIECE_VAL: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function computeCaptured(fen: string, color: PieceColor): { pieces: PieceType[]; advantage: number } {
  const counts = { w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 } };
  try {
    const c = new Chess(fen);
    for (const row of c.board()) {
      for (const cell of row) {
        if (cell) counts[cell.color][cell.type]++;
      }
    }
  } catch {}

  const opp: PieceColor = color === 'w' ? 'b' : 'w';
  const captured: PieceType[] = [];
  const order: PieceType[] = ['q', 'r', 'b', 'n', 'p'];
  for (const t of order) {
    const missing = Math.max(0, START_COUNTS[t] - counts[opp][t]);
    for (let i = 0; i < missing; i++) captured.push(t);
  }

  let matColor = 0;
  let matOpp = 0;
  for (const t of order) {
    matColor += counts[color][t] * PIECE_VAL[t];
    matOpp += counts[opp][t] * PIECE_VAL[t];
  }
  return { pieces: captured, advantage: matColor - matOpp };
}

export function formatClock(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = clamped / 1000;
  if (totalSec < 20) {
    const s = Math.floor(totalSec);
    const tenths = Math.floor((clamped % 1000) / 100);
    return `0:${String(s).padStart(2, '0')}.${tenths}`;
  }
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = Math.floor(totalSec % 60);
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

interface Props {
  name: string;
  rating?: number;
  title?: string;
  avatar?: React.ReactNode;
  color: PieceColor;
  fen: string;
  pieceSet?: PieceSetId;
  timeMs?: number | null;
  isTurn?: boolean;
  connected?: boolean;
  lowTimeWarning?: boolean;
  subtitle?: string;
  speech?: string | null;
}

export const PlayerBar: React.FC<Props> = ({
  name,
  rating,
  title,
  avatar,
  color,
  fen,
  pieceSet = 'staunton',
  timeMs,
  isTurn = false,
  connected,
  lowTimeWarning = true,
  subtitle,
  speech,
}) => {
  const { pieces, advantage } = useMemo(() => computeCaptured(fen, color), [fen, color]);
  const isLow = lowTimeWarning && typeof timeMs === 'number' && timeMs > 0 && timeMs < 20000 && isTurn;

  return (
    <div className="relative flex items-center justify-between gap-2 py-1.5 px-1 min-h-[46px]">
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-9 h-9 rounded-md overflow-hidden shrink-0 flex items-center justify-center border ${
            isTurn ? 'border-[#81b64c] ring-1 ring-[#81b64c]/60' : 'border-white/10'
          } bg-[#3b3936]`}
        >
          {avatar || (
            <span className="text-sm font-black text-white/80">
              {(name || '?').slice(0, 1).toUpperCase()}
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {title && (
              <span className="px-1 py-0.5 text-[10px] font-black rounded bg-[#812826] text-white leading-none">
                {title}
              </span>
            )}
            <span className="font-bold text-sm truncate text-[var(--text-primary)]">{name}</span>
            {typeof rating === 'number' && rating > 0 && (
              <span className="text-xs font-semibold text-[var(--text-muted)]">({rating})</span>
            )}
            {typeof connected === 'boolean' && (
              <span title={connected ? 'Connected' : 'Disconnected'}>
                {connected ? (
                  <Wifi className="w-3 h-3 text-[#81b64c]" />
                ) : (
                  <WifiOff className="w-3 h-3 text-red-400" />
                )}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 h-4 mt-0.5">
            {pieces.length > 0 ? (
              <>
                <div className="flex items-center -space-x-1.5">
                  {pieces.slice(0, 14).map((p, idx) => (
                    <ChessPiece
                      key={idx}
                      type={p}
                      color={color === 'w' ? 'b' : 'w'}
                      pieceSet={pieceSet === 'blindfold' ? 'staunton' : pieceSet}
                      className="w-4 h-4"
                    />
                  ))}
                </div>
                {advantage > 0 && (
                  <span className="text-[11px] font-bold text-[var(--text-muted)] ml-1">
                    +{advantage}
                  </span>
                )}
              </>
            ) : subtitle ? (
              <span className="text-[11px] text-[var(--text-muted)] truncate">{subtitle}</span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Speech bubble from Bot/Coach */}
      {speech && (
        <div className="hidden md:flex items-center max-w-[260px] bg-white text-[#262421] text-xs font-semibold px-3 py-1.5 rounded-lg shadow-lg border border-black/10 animate-fade-in">
          <span className="truncate">{speech}</span>
        </div>
      )}

      {/* Clock */}
      {typeof timeMs === 'number' && (
        <div
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-mono font-bold text-lg sm:text-xl tracking-tight shrink-0 transition-colors ${
            isLow
              ? 'clock-low'
              : isTurn
              ? color === 'w'
                ? 'bg-white text-[#262421] shadow'
                : 'bg-[#1a1917] text-white border border-white/20 shadow'
              : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
          }`}
        >
          {isTurn && <Clock className="w-3.5 h-3.5 opacity-70" />}
          <span>{formatClock(timeMs)}</span>
        </div>
      )}
    </div>
  );
};
