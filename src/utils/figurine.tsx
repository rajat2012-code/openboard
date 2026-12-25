import React from 'react';
import { PieceColor } from '../types';

const WHITE_MAP: Record<string, string> = {
  K: '♔',
  Q: '♕',
  R: '♖',
  B: '♗',
  N: '♘',
};

const BLACK_MAP: Record<string, string> = {
  K: '♚',
  Q: '♛',
  R: '♜',
  B: '♝',
  N: '♞',
};

/**
 * Renders SAN notation with crisp chess piece figurines (e.g. "Nf3" -> "♘f3", "Bxc6" -> "♗xc6")
 * matching the classic Chess.com move list aesthetic.
 */
export function renderFigurineSan(san?: string, color: PieceColor = 'w'): React.ReactNode {
  if (!san) return '';
  const first = san[0];
  const map = color === 'w' ? WHITE_MAP : BLACK_MAP;
  if (map[first]) {
    return (
      <span className="inline-flex items-center gap-0.5 leading-none">
        <span className="text-[15px] leading-none font-normal opacity-95">{map[first]}</span>
        <span>{san.slice(1)}</span>
      </span>
    );
  }
  return <span>{san}</span>;
}
