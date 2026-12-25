import { Chess, Square } from 'chess.js';
import { MoveClassification, PieceColor } from '../types';

const PIECE_NAMES: Record<string, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

const PIECE_VAL: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

export interface TacticalReport {
  tags: string[];
  details: string[];
}

export function analyzeTactics(
  fenBefore: string,
  fenAfter: string,
  san: string,
  uci: string,
  color: PieceColor,
  moveNumber: number
): TacticalReport {
  const tags: string[] = [];
  const details: string[] = [];
  const opp: PieceColor = color === 'w' ? 'b' : 'w';

  try {
    const after = new Chess(fenAfter);
    const before = new Chess(fenBefore);
    const toSq = uci.slice(2, 4) as Square;
    const fromSq = uci.slice(0, 2) as Square;
    const movedPiece = after.get(toSq);
    const capturedPiece = before.get(toSq);

    if (after.isCheckmate()) {
      tags.push('checkmate');
      details.push('Delivers checkmate and ends the game immediately.');
      return { tags, details };
    }

    if (after.isStalemate()) {
      tags.push('stalemate');
      details.push('Results in stalemate — an instant draw.');
      return { tags, details };
    }

    if (after.inCheck()) {
      tags.push('check');
      details.push('Puts the opponent king in check.');
    }

    if (san === 'O-O' || san === 'O-O-O') {
      tags.push('castle');
      details.push(
        san === 'O-O'
          ? 'Tucks the king safely on the kingside and activates the rook.'
          : 'Castles queenside, activating the rook directly on the d-file.'
      );
    }

    if (san.includes('=')) {
      tags.push('promotion');
      details.push('Promotes a pawn into a brand-new powerhouse piece!');
    }

    if (capturedPiece) {
      tags.push('capture');
      const capturedVal = PIECE_VAL[capturedPiece.type] || 1;
      const moverVal = movedPiece ? PIECE_VAL[movedPiece.type] || 1 : 1;
      if (capturedVal > moverVal + 1) {
        tags.push('material-win');
        details.push(`Wins a higher-value ${PIECE_NAMES[capturedPiece.type]} for a ${PIECE_NAMES[movedPiece?.type || 'p']}.`);
      }
    }

    // Fork detection: check if moved piece attacks >= 2 undefended or higher-value enemy pieces
    if (movedPiece && ['n', 'p', 'q', 'b', 'r'].includes(movedPiece.type)) {
      const attackedTargets: { sq: Square; type: string }[] = [];
      for (const row of after.board()) {
        for (const cell of row) {
          if (cell && cell.color === opp && ['k', 'q', 'r', 'b', 'n'].includes(cell.type)) {
            const isDefended = after.isAttacked(cell.square, opp);
            // Check if moved piece specifically attacks it by testing pseudo moves from toSq
            const attackerVal = PIECE_VAL[movedPiece.type];
            const targetVal = PIECE_VAL[cell.type];
            if (after.isAttacked(cell.square, color)) {
              const direct = doesPieceAttackSquare(after, toSq, cell.square);
              if (direct && (cell.type === 'k' || targetVal > attackerVal || !isDefended)) {
                attackedTargets.push({ sq: cell.square, type: cell.type });
              }
            }
          }
        }
      }
      if (attackedTargets.length >= 2) {
        tags.push('fork');
        const names = attackedTargets.slice(0, 2).map((t) => `${PIECE_NAMES[t.type]} on ${t.sq}`);
        details.push(`Forks the ${names[0]} and ${names[1]} simultaneously!`);
      }
    }

    // Check if the moved piece itself is left hanging (undefended and attacked by opponent)
    if (movedPiece && ['n', 'b', 'r', 'q'].includes(movedPiece.type)) {
      const attacked = after.isAttacked(toSq, opp);
      const defended = after.isAttacked(toSq, color);
      if (attacked && !defended) {
        tags.push('hanging');
        details.push(`Leaves the ${PIECE_NAMES[movedPiece.type]} undefended on ${toSq}.`);
      }
    }

    // Opening development & center control
    if (moveNumber <= 10 && movedPiece) {
      if (['n', 'b'].includes(movedPiece.type) && ['1', '8'].includes(fromSq[1])) {
        tags.push('development');
        details.push(`Develops the ${PIECE_NAMES[movedPiece.type]} toward active central squares.`);
      }
      if (movedPiece.type === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(toSq)) {
        tags.push('center');
        details.push('Fights directly for control of the center.');
      }
    }

    // Passed pawn detection
    if (movedPiece?.type === 'p') {
      const file = toSq[0];
      const rank = parseInt(toSq[1], 10);
      const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
      const fi = files.indexOf(file);
      let isPassed = true;
      for (const row of after.board()) {
        for (const cell of row) {
          if (cell && cell.type === 'p' && cell.color === opp) {
            const cfi = files.indexOf(cell.square[0]);
            const crank = parseInt(cell.square[1], 10);
            if (Math.abs(cfi - fi) <= 1) {
              if ((color === 'w' && crank > rank) || (color === 'b' && crank < rank)) {
                isPassed = false;
              }
            }
          }
        }
      }
      if (isPassed && ((color === 'w' && rank >= 5) || (color === 'b' && rank <= 4))) {
        tags.push('passed-pawn');
        details.push(`Pushes a dangerous passed pawn to ${toSq}.`);
      }
    }

    // Endgame detection
    const totalNonKing = after
      .board()
      .flat()
      .filter((p) => p && p.type !== 'k' && p.type !== 'p').length;
    if (totalNonKing <= 6) {
      tags.push('endgame');
    }
  } catch {}

  return { tags, details };
}

function doesPieceAttackSquare(chess: Chess, from: Square, to: Square): boolean {
  const piece = chess.get(from);
  if (!piece) return false;
  const f1 = from.charCodeAt(0) - 97;
  const r1 = parseInt(from[1], 10) - 1;
  const f2 = to.charCodeAt(0) - 97;
  const r2 = parseInt(to[1], 10) - 1;
  const df = f2 - f1;
  const dr = r2 - r1;
  const adf = Math.abs(df);
  const adr = Math.abs(dr);

  if (piece.type === 'n') return (adf === 1 && adr === 2) || (adf === 2 && adr === 1);
  if (piece.type === 'k') return adf <= 1 && adr <= 1 && (adf + adr > 0);
  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? 1 : -1;
    return adf === 1 && dr === dir;
  }

  const isDiag = adf === adr && adf > 0;
  const isOrtho = (df === 0 || dr === 0) && (adf + adr > 0);
  if (piece.type === 'b' && !isDiag) return false;
  if (piece.type === 'r' && !isOrtho) return false;
  if (piece.type === 'q' && !isDiag && !isOrtho) return false;

  // Check clear line between from and to
  const stepF = df === 0 ? 0 : df > 0 ? 1 : -1;
  const stepR = dr === 0 ? 0 : dr > 0 ? 1 : -1;
  let cf = f1 + stepF;
  let cr = r1 + stepR;
  while (cf !== f2 || cr !== r2) {
    const sq = `${String.fromCharCode(97 + cf)}${cr + 1}` as Square;
    if (chess.get(sq)) return false;
    cf += stepF;
    cr += stepR;
  }
  return true;
}

export function generateCoachCommentary(params: {
  san: string;
  classification: MoveClassification;
  bestMoveSan: string;
  openingName?: string;
  tactics: TacticalReport;
  evalAfterText: string;
}): string {
  const { san, classification, bestMoveSan, openingName, tactics, evalAfterText } = params;
  const extra = tactics.details.length > 0 ? ` ${tactics.details[0]}` : '';

  switch (classification) {
    case 'brilliant':
      return `${san} is Brilliant! You found a strong sacrifice that keeps the attack roaring.${extra}`;
    case 'great':
      return `${san} is a Great move — the only way to keep control here (${evalAfterText}).${extra}`;
    case 'best':
      return `${san} is the best move.${extra || ` This keeps your position optimal (${evalAfterText}).`}`;
    case 'excellent':
      return `${san} is an excellent move!${bestMoveSan && bestMoveSan !== san ? ` Almost equal to ${bestMoveSan}.` : ''}${extra}`;
    case 'good':
      return `${san} is a good move.${bestMoveSan && bestMoveSan !== san ? ` ${bestMoveSan} was a bit better.` : ''}${extra}`;
    case 'book':
      return `${san} is a book move${openingName ? ` in the ${openingName}` : ''}.${extra || ' Well-known opening theory.'}`;
    case 'inaccuracy':
      return `${san} is an inaccuracy.${bestMoveSan && bestMoveSan !== san ? ` ${bestMoveSan} was better.` : ''}${extra}`;
    case 'mistake':
      return `${san} is a mistake.${bestMoveSan && bestMoveSan !== san ? ` ${bestMoveSan} was stronger here.` : ''}${extra}`;
    case 'miss':
      return `You missed a big chance!${bestMoveSan && bestMoveSan !== san ? ` ${bestMoveSan} would have punished your opponent's error.` : ''}`;
    case 'blunder':
      return `${san} is a blunder.${bestMoveSan && bestMoveSan !== san ? ` ${bestMoveSan} was much better (${evalAfterText}).` : ` Evaluation swung to ${evalAfterText}.`}${extra}`;
  }
}
