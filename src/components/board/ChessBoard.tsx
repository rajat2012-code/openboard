import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Square as ChessSquare } from 'chess.js';
import {
  AppSettings,
  Arrow,
  MoveClassification,
  PieceColor,
  PieceType,
} from '../../types';
import { BOARD_THEME_MAP } from '../../data/themes';
import { ChessPiece } from './ChessPiece';
import { ClassificationBadge } from './ClassificationBadge';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

interface Props {
  fen: string;
  orientation?: PieceColor;
  settings: AppSettings;
  interactive?: boolean;
  allowedColor?: PieceColor | 'both' | 'none';
  lastMove?: { from: string; to: string } | null;
  moveBadge?: { square: string; classification: MoveClassification } | null;
  arrows?: Arrow[];
  highlights?: { square: string; color: string }[];
  premove?: { from: string; to: string } | null;
  onMove?: (move: { from: string; to: string; promotion?: string }) => boolean | void;
  onPremove?: (move: { from: string; to: string; promotion?: string } | null) => void;
  onSquareClick?: (square: string) => void;
  showCoordinates?: boolean;
  className?: string;
}

function squareToCoords(sq: string, orientation: PieceColor): { x: number; y: number } {
  const f = FILES.indexOf(sq[0]);
  const r = RANKS.indexOf(sq[1]);
  if (orientation === 'w') return { x: f * 12.5 + 6.25, y: r * 12.5 + 6.25 };
  return { x: (7 - f) * 12.5 + 6.25, y: (7 - r) * 12.5 + 6.25 };
}

export const ChessBoard: React.FC<Props> = ({
  fen,
  orientation = 'w',
  settings,
  interactive = true,
  allowedColor = 'both',
  lastMove = null,
  moveBadge = null,
  arrows = [],
  highlights = [],
  premove = null,
  onMove,
  onPremove,
  onSquareClick,
  showCoordinates = true,
  className = '',
}) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const theme = BOARD_THEME_MAP[settings.boardTheme] || BOARD_THEME_MAP.green;

  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    from: string;
    piece: { type: PieceType; color: PieceColor };
    x: number;
    y: number;
  } | null>(null);
  const [userArrows, setUserArrows] = useState<Arrow[]>([]);
  const [userHighlights, setUserHighlights] = useState<Map<string, string>>(new Map());
  const [arrowDragFrom, setArrowDragFrom] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    color: PieceColor;
    isPremove?: boolean;
  } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  // Clear user drawings when position changes sharply
  useEffect(() => {
    setSelectedSq(null);
    setPendingPromotion(null);
  }, [fen]);

  // Escape clears drawings
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUserArrows([]);
        setUserHighlights(new Map());
        setSelectedSq(null);
        setPendingPromotion(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const orderedFiles = orientation === 'w' ? FILES : [...FILES].reverse();
  const orderedRanks = orientation === 'w' ? RANKS : [...RANKS].reverse();

  const boardMap = useMemo(() => {
    const map = new Map<string, { type: PieceType; color: PieceColor }>();
    const grid = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = grid[r][c];
        if (cell) {
          map.set(cell.square, { type: cell.type, color: cell.color });
        }
      }
    }
    return map;
  }, [chess]);

  const checkSquare = useMemo(() => {
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    for (const [sq, p] of boardMap.entries()) {
      if (p.type === 'k' && p.color === turn) return sq;
    }
    return null;
  }, [chess, boardMap]);

  const legalTargets = useMemo(() => {
    const map = new Map<string, { isCapture: boolean; isPromotion: boolean }>();
    if (!selectedSq || !settings.highlightLegalMoves) return map;
    const p = boardMap.get(selectedSq);
    if (!p) return map;
    if (allowedColor !== 'both' && allowedColor !== p.color) return map;
    if (chess.turn() !== p.color) return map;
    try {
      const moves = chess.moves({ square: selectedSq as ChessSquare, verbose: true });
      for (const m of moves) {
        map.set(m.to, { isCapture: Boolean(m.captured), isPromotion: Boolean(m.promotion) });
      }
    } catch {}
    return map;
  }, [selectedSq, chess, boardMap, allowedColor, settings.highlightLegalMoves]);

  const getSquareAtPoint = useCallback(
    (clientX: number, clientY: number): string | null => {
      const rect = boardRef.current?.getBoundingClientRect();
      if (!rect) return null;
      const rx = (clientX - rect.left) / rect.width;
      const ry = (clientY - rect.top) / rect.height;
      if (rx < 0 || rx >= 1 || ry < 0 || ry >= 1) return null;
      const fi = Math.floor(rx * 8);
      const ri = Math.floor(ry * 8);
      return `${orderedFiles[fi]}${orderedRanks[ri]}`;
    },
    [orderedFiles, orderedRanks]
  );

  const attemptMove = useCallback(
    (from: string, to: string) => {
      if (from === to) return false;
      const piece = boardMap.get(from);
      if (!piece || !interactive || allowedColor === 'none') return false;

      // Clear premove on manual action
      const isMyColor = allowedColor === 'both' || allowedColor === piece.color;
      if (!isMyColor) return false;

      // Check if it's opponent's turn -> allow premove
      if (chess.turn() !== piece.color) {
        if (settings.enablePremoves && onPremove && allowedColor !== 'both') {
          const isPromo =
            piece.type === 'p' &&
            ((piece.color === 'w' && to[1] === '8') || (piece.color === 'b' && to[1] === '1'));
          if (isPromo && !settings.autoQueen) {
            setPendingPromotion({ from, to, color: piece.color, isPremove: true });
            return true;
          }
          onPremove({ from, to, promotion: isPromo ? 'q' : undefined });
          setSelectedSq(null);
          return true;
        }
        return false;
      }

      // Check legal moves
      const legal = chess.moves({ square: from as ChessSquare, verbose: true });
      const match = legal.find((m) => m.to === to);
      if (!match) return false;

      if (match.promotion && !settings.autoQueen) {
        setPendingPromotion({ from, to, color: piece.color });
        return true;
      }

      const res = onMove?.({ from, to, promotion: match.promotion ? 'q' : undefined });
      setSelectedSq(null);
      return res !== false;
    },
    [boardMap, interactive, allowedColor, chess, settings.enablePremoves, settings.autoQueen, onMove, onPremove]
  );

  const handlePointerDown = (e: React.PointerEvent, sq: string) => {
    // Right click starts drawing arrow/highlight
    if (e.button === 2) {
      e.preventDefault();
      setArrowDragFrom(sq);
      return;
    }
    if (e.button !== 0) return;

    // Clear drawings on left click
    if (userArrows.length > 0) setUserArrows([]);
    if (userHighlights.size > 0) setUserHighlights(new Map());

    onSquareClick?.(sq);
    if (!interactive) return;

    const piece = boardMap.get(sq);

    // Click-to-move if a square is already selected
    if (selectedSq && selectedSq !== sq) {
      if (attemptMove(selectedSq, sq)) {
        return;
      }
    }

    if (piece && (allowedColor === 'both' || allowedColor === piece.color)) {
      if (chess.turn() !== piece.color && !settings.enablePremoves) {
        setSelectedSq(null);
        return;
      }
      setSelectedSq(sq);

      if (settings.moveMethod !== 'click') {
        const rect = boardRef.current?.getBoundingClientRect();
        if (rect) {
          setDragState({
            from: sq,
            piece,
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          });
        }
      }
    } else {
      setSelectedSq(null);
      onPremove?.(null);
    }
  };

  useEffect(() => {
    if (!dragState) return;
    const onMoveWin = (e: PointerEvent) => {
      const rect = boardRef.current?.getBoundingClientRect();
      if (!rect) return;
      setDragState((prev) =>
        prev ? { ...prev, x: e.clientX - rect.left, y: e.clientY - rect.top } : null
      );
    };
    const onUpWin = (e: PointerEvent) => {
      const targetSq = getSquareAtPoint(e.clientX, e.clientY);
      if (targetSq && targetSq !== dragState.from) {
        attemptMove(dragState.from, targetSq);
      }
      setDragState(null);
    };
    window.addEventListener('pointermove', onMoveWin);
    window.addEventListener('pointerup', onUpWin);
    return () => {
      window.removeEventListener('pointermove', onMoveWin);
      window.removeEventListener('pointerup', onUpWin);
    };
  }, [dragState, getSquareAtPoint, attemptMove]);

  const handlePointerUp = (e: React.PointerEvent, sq: string) => {
    if (e.button === 2 && arrowDragFrom) {
      const color = e.shiftKey
        ? '#e04f4f'
        : e.altKey
        ? '#3b82f6'
        : e.ctrlKey || e.metaKey
        ? '#81b64c'
        : settings.arrowColor || '#f59e0b';

      if (arrowDragFrom === sq) {
        // Toggle square highlight
        setUserHighlights((prev) => {
          const next = new Map(prev);
          if (next.get(sq) === color) next.delete(sq);
          else next.set(sq, color);
          return next;
        });
      } else {
        setUserArrows((prev) => {
          const exists = prev.findIndex((a) => a.from === arrowDragFrom && a.to === sq);
          if (exists >= 0) {
            return prev.filter((_, i) => i !== exists);
          }
          return [...prev, { from: arrowDragFrom, to: sq, color }];
        });
      }
      setArrowDragFrom(null);
    }
  };

  const allArrows = useMemo(() => [...arrows, ...userArrows], [arrows, userArrows]);
  const externalHighlightMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const h of highlights) m.set(h.square, h.color);
    return m;
  }, [highlights]);

  const coordOutside = showCoordinates && settings.coordinates === 'outside';
  const coordInside = showCoordinates && settings.coordinates === 'inside';

  const getTextureClass = () => {
    if (theme.texture === 'wood') return 'bg-gradient-to-br from-white/5 to-black/10';
    if (theme.texture === 'marble') return 'bg-gradient-to-tr from-white/10 via-transparent to-black/5';
    return '';
  };

  return (
    <div className={`relative select-none ${className}`}>
      <div className={coordOutside ? 'pl-5 pb-5 relative' : 'relative'}>
        {/* Outside rank labels */}
        {coordOutside && (
          <div className="absolute left-0 top-0 bottom-5 w-4 flex flex-col justify-around items-center text-[11px] font-bold text-[var(--text-muted)]">
            {orderedRanks.map((r) => (
              <span key={r}>{r}</span>
            ))}
          </div>
        )}

        <div
          ref={boardRef}
          onContextMenu={(e) => e.preventDefault()}
          className={`relative aspect-square w-full rounded overflow-hidden shadow-2xl border border-black/30 touch-none ${getTextureClass()}`}
        >
          {/* 8x8 Grid */}
          <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
            {orderedRanks.map((rank, rIdx) =>
              orderedFiles.map((file, fIdx) => {
                const sq = `${file}${rank}`;
                const isLight = (FILES.indexOf(file) + RANKS.indexOf(rank)) % 2 === 0;
                const isLast =
                  settings.highlightLastMove &&
                  lastMove &&
                  (lastMove.from === sq || lastMove.to === sq);
                const isPremove = premove && (premove.from === sq || premove.to === sq);
                const isSelected = selectedSq === sq;
                const isCheck = checkSquare === sq;
                const extHl = externalHighlightMap.get(sq);
                const userHl = userHighlights.get(sq);

                let bg = isLight ? theme.light : theme.dark;
                if (isLast || isSelected) {
                  bg = isLight ? theme.highlightLight : theme.highlightDark;
                }
                if (isPremove) {
                  bg = isLight ? theme.premoveLight : theme.premoveDark;
                }

                const piece = boardMap.get(sq);
                const isBeingDragged = dragState?.from === sq;
                const legalInfo = legalTargets.get(sq);
                const showBadge =
                  settings.showMoveBadges && moveBadge && moveBadge.square === sq;

                return (
                  <div
                    key={sq}
                    onPointerDown={(e) => handlePointerDown(e, sq)}
                    onPointerUp={(e) => handlePointerUp(e, sq)}
                    style={{ backgroundColor: bg }}
                    className="relative flex items-center justify-center cursor-pointer"
                  >
                    {/* Check radial glow */}
                    {isCheck && (
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          background:
                            'radial-gradient(circle, rgba(255,0,0,0.85) 0%, rgba(230,0,0,0.45) 45%, rgba(255,0,0,0) 80%)',
                        }}
                      />
                    )}

                    {/* Highlight overlays */}
                    {extHl && (
                      <div
                        className="absolute inset-0 pointer-events-none opacity-45"
                        style={{ backgroundColor: extHl }}
                      />
                    )}
                    {userHl && (
                      <div
                        className="absolute inset-0 pointer-events-none opacity-55"
                        style={{ backgroundColor: userHl }}
                      />
                    )}

                    {/* Inside coordinates */}
                    {coordInside && fIdx === 0 && (
                      <span
                        className="absolute top-0.5 left-1 text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none"
                        style={{ color: isLight ? theme.coordLight : theme.coordDark }}
                      >
                        {rank}
                      </span>
                    )}
                    {coordInside && rIdx === 7 && (
                      <span
                        className="absolute bottom-0.5 right-1 text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none"
                        style={{ color: isLight ? theme.coordLight : theme.coordDark }}
                      >
                        {file}
                      </span>
                    )}

                    {/* Piece */}
                    {piece && !isBeingDragged && (
                      <ChessPiece
                        type={piece.type}
                        color={piece.color}
                        pieceSet={settings.pieceSet}
                        className="w-[88%] h-[88%] z-10"
                      />
                    )}

                    {/* Legal move indicator */}
                    {legalInfo && !legalInfo.isCapture && (
                      <div className="absolute w-[30%] h-[30%] rounded-full bg-black/20 pointer-events-none z-20" />
                    )}
                    {legalInfo && legalInfo.isCapture && (
                      <div className="absolute inset-[6%] rounded-full border-[5px] border-black/20 pointer-events-none z-20" />
                    )}

                    {/* Move Classification Badge pinned on target square */}
                    {showBadge && (
                      <div className="absolute -top-1 -right-1 z-30 animate-badge-pop pointer-events-none">
                        <ClassificationBadge classification={moveBadge.classification} size="md" />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* SVG Arrows Layer */}
          {allArrows.length > 0 && (
            <svg
              viewBox="0 0 100 100"
              className="absolute inset-0 w-full h-full pointer-events-none z-20"
            >
              <defs>
                {Array.from(new Set(allArrows.map((a) => a.color))).map((col) => (
                  <marker
                    key={col}
                    id={`arrow-${col.replace('#', '')}`}
                    markerWidth="4"
                    markerHeight="4"
                    refX="2.7"
                    refY="2"
                    orient="auto"
                  >
                    <path d="M0,0.4 L3.3,2 L0,3.6 Z" fill={col} />
                  </marker>
                ))}
              </defs>
              {allArrows.map((a, i) => {
                const start = squareToCoords(a.from, orientation);
                const end = squareToCoords(a.to, orientation);
                const dx = end.x - start.x;
                const dy = end.y - start.y;
                const len = Math.sqrt(dx * dx + dy * dy);
                if (len < 1) return null;
                const shorten = 2.6;
                const ex = end.x - (dx / len) * shorten;
                const ey = end.y - (dy / len) * shorten;
                return (
                  <line
                    key={i}
                    x1={start.x}
                    y1={start.y}
                    x2={ex}
                    y2={ey}
                    stroke={a.color}
                    strokeOpacity={0.82}
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    markerEnd={`url(#arrow-${a.color.replace('#', '')})`}
                  />
                );
              })}
            </svg>
          )}

          {/* Dragging ghost piece */}
          {dragState && (
            <div
              className="absolute pointer-events-none z-40"
              style={{
                width: '12.5%',
                height: '12.5%',
                left: dragState.x,
                top: dragState.y,
                transform: 'translate(-50%, -55%) scale(1.12)',
              }}
            >
              <ChessPiece
                type={dragState.piece.type}
                color={dragState.piece.color}
                pieceSet={settings.pieceSet}
                className="w-full h-full"
              />
            </div>
          )}

          {/* Promotion Picker Modal */}
          {pendingPromotion && (
            <div
              className="absolute inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-[1px]"
              onClick={() => setPendingPromotion(null)}
            >
              <div
                className="bg-[#262421] border border-white/15 rounded-xl p-3 flex items-center gap-2 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                {(['q', 'r', 'b', 'n'] as PieceType[]).map((pt) => (
                  <button
                    key={pt}
                    onClick={() => {
                      const { from, to, isPremove } = pendingPromotion;
                      setPendingPromotion(null);
                      setSelectedSq(null);
                      if (isPremove) {
                        onPremove?.({ from, to, promotion: pt });
                      } else {
                        onMove?.({ from, to, promotion: pt });
                      }
                    }}
                    className="w-14 h-14 rounded-lg bg-[#3a3835] hover:bg-[#81b64c] flex items-center justify-center transition-colors"
                    title={`Promote to ${pt.toUpperCase()}`}
                  >
                    <ChessPiece
                      type={pt}
                      color={pendingPromotion.color}
                      pieceSet={settings.pieceSet === 'blindfold' ? 'staunton' : settings.pieceSet}
                      className="w-12 h-12"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Outside file labels */}
        {coordOutside && (
          <div className="absolute left-5 right-0 bottom-0 h-4 flex justify-around items-center text-[11px] font-bold text-[var(--text-muted)]">
            {orderedFiles.map((f) => (
              <span key={f}>{f}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
