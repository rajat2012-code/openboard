import { Chess } from 'chess.js';
import { EvalScore, MoveClassification, PieceColor } from '../types';

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export function scoreToCp(score: EvalScore): number {
  if (score.type === 'mate') {
    return score.value > 0 ? 10000 - Math.abs(score.value) * 10 : -10000 + Math.abs(score.value) * 10;
  }
  return score.value;
}

/**
 * Win probability percentage [0..100] from the specified side's perspective
 * using the standard Chess.com / Lichess logistic curve.
 */
export function evalToWinProb(score: EvalScore, perspective: PieceColor): number {
  const cpWhite = scoreToCp(score);
  const cp = perspective === 'w' ? cpWhite : -cpWhite;
  const prob = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
  return Math.max(0, Math.min(100, prob));
}

export function materialCount(fen: string, color: PieceColor): number {
  const c = new Chess(fen);
  let total = 0;
  for (const row of c.board()) {
    for (const sq of row) {
      if (sq && sq.color === color) {
        total += PIECE_VALUES[sq.type] || 0;
      }
    }
  }
  return total;
}

export function getMaterialDiff(fen: string): { w: number; b: number; advantage: number } {
  const w = materialCount(fen, 'w');
  const b = materialCount(fen, 'b');
  return { w, b, advantage: w - b };
}

export interface ClassifyParams {
  playedUci: string;
  bestUci: string;
  secondBestScore?: EvalScore | null;
  evalBefore: EvalScore;
  evalAfter: EvalScore;
  color: PieceColor;
  fenBefore: string;
  fenAfter: string;
  isBook: boolean;
  prevClassification?: MoveClassification;
  isCapture: boolean;
}

export function classifyMove(params: ClassifyParams): {
  classification: MoveClassification;
  winProbBefore: number;
  winProbAfter: number;
  winProbLoss: number;
} {
  const winProbBefore = evalToWinProb(params.evalBefore, params.color);
  const winProbAfter = evalToWinProb(params.evalAfter, params.color);
  const winProbLoss = Math.max(0, winProbBefore - winProbAfter);

  if (params.isBook) {
    return { classification: 'book', winProbBefore, winProbAfter, winProbLoss: 0 };
  }

  const playedBest = params.playedUci.toLowerCase() === params.bestUci.toLowerCase();
  const cpAfterForMover = params.color === 'w' ? scoreToCp(params.evalAfter) : -scoreToCp(params.evalAfter);

  // Detect sacrifice: player loses >= 2 material (or moved a valuable piece onto an attacked square) while keeping strong eval
  const matBefore = materialCount(params.fenBefore, params.color) - materialCount(params.fenBefore, params.color === 'w' ? 'b' : 'w');
  const matAfter = materialCount(params.fenAfter, params.color) - materialCount(params.fenAfter, params.color === 'w' ? 'b' : 'w');
  const droppedMaterial = matBefore - matAfter;

  let movedIntoAttack = false;
  try {
    const afterChess = new Chess(params.fenAfter);
    const toSq = params.playedUci.slice(2, 4) as any;
    const movedPiece = afterChess.get(toSq);
    if (movedPiece && ['n', 'b', 'r', 'q'].includes(movedPiece.type)) {
      const opp: PieceColor = params.color === 'w' ? 'b' : 'w';
      if (afterChess.isAttacked(toSq, opp)) {
        const val = PIECE_VALUES[movedPiece.type];
        if (!params.isCapture && val >= 3) {
          movedIntoAttack = true;
        }
      }
    }
  } catch {}

  const isSacrifice = droppedMaterial >= 2 || (movedIntoAttack && cpAfterForMover >= -40);

  // Checkmate or forced mate preservation counts as Best / Brilliant
  const isMateAfter =
    params.evalAfter.type === 'mate' &&
    ((params.color === 'w' && params.evalAfter.value > 0) ||
      (params.color === 'b' && params.evalAfter.value < 0));

  // Brilliant: a sound sacrifice that is best (or nearly best) and leaves mover better or holding a draw
  if (
    isSacrifice &&
    winProbLoss <= 3.5 &&
    winProbAfter >= 42 &&
    !(params.evalBefore.type === 'cp' && winProbBefore >= 95 && !playedBest)
  ) {
    return { classification: 'brilliant', winProbBefore, winProbAfter, winProbLoss };
  }

  // Great: found the only winning/holding move in a sharp position
  if (params.secondBestScore) {
    const secondProb = evalToWinProb(params.secondBestScore, params.color);
    const gap = winProbAfter - secondProb;
    if ((playedBest || winProbLoss <= 1.2) && gap >= 16 && winProbAfter >= 40) {
      return { classification: 'great', winProbBefore, winProbAfter, winProbLoss };
    }
  }

  if (playedBest || winProbLoss <= 0.6 || (isMateAfter && winProbLoss <= 2)) {
    return { classification: 'best', winProbBefore, winProbAfter, winProbLoss };
  }

  // Miss: opponent just made a mistake/miss/blunder and we failed to punish it
  if (
    params.prevClassification &&
    ['mistake', 'blunder', 'miss'].includes(params.prevClassification) &&
    winProbLoss >= 8 &&
    winProbBefore >= 55
  ) {
    return { classification: 'miss', winProbBefore, winProbAfter, winProbLoss };
  }

  // Standard win-probability thresholds
  if (winProbLoss <= 2.3) {
    return { classification: 'excellent', winProbBefore, winProbAfter, winProbLoss };
  }
  if (winProbLoss <= 5.5) {
    return { classification: 'good', winProbBefore, winProbAfter, winProbLoss };
  }
  if (winProbLoss <= 10.5) {
    return { classification: 'inaccuracy', winProbBefore, winProbAfter, winProbLoss };
  }
  if (winProbLoss <= 20) {
    return { classification: 'mistake', winProbBefore, winProbAfter, winProbLoss };
  }
  return { classification: 'blunder', winProbBefore, winProbAfter, winProbLoss };
}

/**
 * Compute per-move accuracy and aggregate game accuracy using the classic
 * exponential win-probability decay formula.
 */
export function moveAccuracy(winProbLoss: number): number {
  const acc = 103.1668 * Math.exp(-0.04354 * winProbLoss) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}

export function calculateGameAccuracy(losses: number[]): number {
  if (losses.length === 0) return 100;
  const accs = losses.map(moveAccuracy);
  const mean = accs.reduce((a, b) => a + b, 0) / accs.length;
  // Blend arithmetic and gentle harmonic weighting so blunders feel realistic
  const invSum = accs.reduce((a, b) => a + 1 / Math.max(12, b), 0);
  const harmonic = accs.length / invSum;
  return Number(Math.max(0, Math.min(100, mean * 0.65 + harmonic * 0.35)).toFixed(1));
}

export function accuracyToGrade(acc: number): string {
  if (acc >= 94) return 'Grandmaster';
  if (acc >= 86) return 'Master';
  if (acc >= 76) return 'Strong';
  if (acc >= 66) return 'Solid';
  if (acc >= 54) return 'Developing';
  return 'Rough';
}

export function estimateGameRating(accuracy: number, opponentRating = 1500): number {
  const base = 400 + accuracy * 22;
  const blended = base * 0.72 + opponentRating * 0.28;
  return Math.max(100, Math.min(3400, Math.round(blended / 25) * 25));
}
