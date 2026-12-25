import { Chess } from 'chess.js';
import {
  EvalScore,
  GameReviewResult,
  MoveClassification,
  PhaseGrades,
  ReviewedMove,
} from '../types';
import { AnalysisResult, formatEvalScore, getReviewWorkerPool } from './stockfishWorker';
import {
  accuracyToGrade,
  calculateGameAccuracy,
  classifyMove,
  estimateGameRating,
} from './classifier';
import { analyzeTactics, generateCoachCommentary } from './tacticalAnalyzer';
import { lookupOpeningByFen } from '../data/openings';

function emptyCounts(): Record<MoveClassification, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };
}

function uciLineToSan(fen: string, pv: string[], maxLen = 5): string[] {
  const out: string[] = [];
  try {
    const c = new Chess(fen);
    for (let i = 0; i < Math.min(pv.length, maxLen); i++) {
      const uci = pv[i];
      if (!uci || uci.length < 4) break;
      const mv = c.move({
        from: uci.slice(0, 2) as any,
        to: uci.slice(2, 4) as any,
        promotion: (uci[4] || undefined) as any,
      });
      if (!mv) break;
      out.push(mv.san);
    }
  } catch {}
  return out;
}

export interface ReviewProgress {
  current: number;
  total: number;
  percent: number;
  currentSan: string;
}

/**
 * Turbo-charged single-pass Game Review engine:
 * 1. Analyzes each unique FEN ONCE (reusing eval[i+1] as move[i]'s evalAfter -> 2x faster immediately!)
 * 2. Runs up to 4 Stockfish Web Workers in parallel (3x–4x additional speedup!)
 * 3. Uses smart per-position movetime caps so sharp positions never stall
 * 4. Short-circuits terminal positions (checkmate/stalemate/draw) & opening book evaluations
 */
export async function runFullGameReview(opts: {
  pgn: string;
  depth?: number;
  whiteName?: string;
  blackName?: string;
  whiteRating?: number;
  blackRating?: number;
  result?: string;
  onProgress?: (p: ReviewProgress) => void;
  shouldCancel?: () => boolean;
}): Promise<GameReviewResult> {
  const parser = new Chess();
  parser.loadPgn(opts.pgn);

  const headers = parser.header();
  const history = parser.history({ verbose: true });

  const whiteName = opts.whiteName || headers.White || 'White';
  const blackName = opts.blackName || headers.Black || 'Black';
  const whiteRating =
    opts.whiteRating || (headers.WhiteElo ? parseInt(headers.WhiteElo, 10) : undefined);
  const blackRating =
    opts.blackRating || (headers.BlackElo ? parseInt(headers.BlackElo, 10) : undefined);
  const result = opts.result || headers.Result || '*';
  const depth = opts.depth || 10;

  // Smart per-position time cap so reviews stay blazing fast even in complex middlegames
  const moveTimeMs =
    depth <= 8 ? 110 : depth <= 10 ? 220 : depth <= 13 ? 450 : 850;

  const total = history.length;

  // Precompute all FENs [0..total] (where fens[0] is starting position and fens[i+1] is after move i)
  const fens: string[] = [];
  const tmp = new Chess();
  fens.push(tmp.fen());
  const openingMatches: ({ name: string; eco: string } | null)[] = [null];
  let stillInBook = true;
  let lastOpeningName = 'Starting Position';
  let lastEco = 'A00';

  for (let i = 0; i < total; i++) {
    tmp.move(history[i]);
    const fenAfter = tmp.fen();
    fens.push(fenAfter);
    const op = stillInBook && i < 16 ? lookupOpeningByFen(fenAfter) : null;
    if (op) {
      openingMatches.push({ name: op.name, eco: op.eco });
      lastOpeningName = op.name;
      lastEco = op.eco;
    } else {
      openingMatches.push(null);
      if (i > 12) stillInBook = false;
    }
  }

  // Decide which positions need Stockfish analysis (total + 1 unique positions, minus terminal & trivial book)
  const positionResults: (AnalysisResult | null)[] = new Array(total + 1).fill(null);
  const jobs: number[] = [];

  for (let i = 0; i <= total; i++) {
    const c = new Chess(fens[i]);
    if (c.isCheckmate()) {
      const winnerSign = c.turn() === 'w' ? -1 : 1; // side to move is mated
      positionResults[i] = {
        bestMove: '',
        lines: [{ multipv: 1, depth: 1, score: { type: 'mate', value: winnerSign }, pv: [] }],
      };
      continue;
    }
    if (c.isDraw() || c.isStalemate()) {
      positionResults[i] = {
        bestMove: '',
        lines: [{ multipv: 1, depth: 1, score: { type: 'cp', value: 0 }, pv: [] }],
      };
      continue;
    }
    // Instant baseline for start position (i === 0) so we don't waste an engine call
    if (i === 0) {
      positionResults[0] = {
        bestMove: 'e2e4',
        lines: [{ multipv: 1, depth: 1, score: { type: 'cp', value: 28 }, pv: ['e2e4', 'e7e5'] }],
      };
      continue;
    }
    // If both move i-1 and move i are verified book theory moves, skip deep search on the interior book ply
    if (i < total && openingMatches[i] && openingMatches[i + 1]) {
      const uciNext = `${history[i].from}${history[i].to}${history[i].promotion || ''}`;
      positionResults[i] = {
        bestMove: uciNext,
        lines: [{ multipv: 1, depth: 1, score: { type: 'cp', value: 22 }, pv: [uciNext] }],
      };
      continue;
    }
    jobs.push(i);
  }

  // Run jobs in parallel across up to 3–4 Stockfish Web Workers
  const hw = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 3;
  const workerCount = Math.min(Math.max(2, hw - 1), 4, Math.max(1, jobs.length));
  const pool = getReviewWorkerPool(workerCount);
  let nextJobIdx = 0;
  let completedJobs = 0;
  const totalJobs = Math.max(1, jobs.length);

  opts.onProgress?.({
    current: 0,
    total,
    percent: 5,
    currentSan: 'Warming up Stockfish…',
  });

  await Promise.all(
    pool.map(async (worker) => {
      await worker.init();
      while (true) {
        if (opts.shouldCancel?.()) throw new Error('CANCELLED');
        const myPtr = nextJobIdx++;
        if (myPtr >= jobs.length) break;
        const posIdx = jobs[myPtr];
        const res = await worker.analyze({
          fen: fens[posIdx],
          depth,
          moveTimeMs,
          multipv: posIdx < total ? 2 : 1,
        });
        positionResults[posIdx] = res;
        completedJobs++;
        const mvSan = posIdx > 0 ? history[posIdx - 1]?.san || '' : 'Start';
        opts.onProgress?.({
          current: Math.min(total, Math.round((completedJobs / totalJobs) * total)),
          total,
          percent: Math.min(98, Math.round(5 + (completedJobs / totalJobs) * 93)),
          currentSan: mvSan,
        });
      }
    })
  );

  if (opts.shouldCancel?.()) throw new Error('CANCELLED');

  // Assemble classifications, tactics & commentary from cached position evaluations
  const reviewedMoves: ReviewedMove[] = [];
  let prevClass: MoveClassification | undefined;

  for (let i = 0; i < total; i++) {
    const mv = history[i];
    const fenBefore = fens[i];
    const fenAfter = fens[i + 1];
    const uci = `${mv.from}${mv.to}${mv.promotion || ''}`;
    const ply = i + 1;
    const moveNumber = Math.floor(i / 2) + 1;

    const beforeRes = positionResults[i];
    const afterRes = positionResults[i + 1];
    const line1 = beforeRes?.lines[0];
    const line2 = beforeRes?.lines[1];

    const evalBefore: EvalScore = line1?.score || { type: 'cp', value: 25 };
    const evalAfter: EvalScore = afterRes?.lines[0]?.score || evalBefore;
    const bestMoveUci = beforeRes?.bestMove || line1?.pv[0] || uci;
    const bestLineSan = uciLineToSan(fenBefore, line1?.pv || [bestMoveUci], 5);
    const bestMoveSan = bestLineSan[0] || mv.san;
    const opening = openingMatches[i + 1];

    const cls = classifyMove({
      playedUci: uci,
      bestUci: bestMoveUci,
      secondBestScore: line2?.score || null,
      evalBefore,
      evalAfter,
      color: mv.color,
      fenBefore,
      fenAfter,
      isBook: Boolean(opening && ply <= 16),
      prevClassification: prevClass,
      isCapture: Boolean(mv.captured),
    });

    const tactics = analyzeTactics(fenBefore, fenAfter, mv.san, uci, mv.color, moveNumber);
    const commentary = generateCoachCommentary({
      san: mv.san,
      classification: cls.classification,
      bestMoveSan,
      openingName: opening?.name || lastOpeningName,
      tactics,
      evalAfterText: formatEvalScore(evalAfter),
    });

    reviewedMoves.push({
      ply,
      moveNumber,
      color: mv.color,
      san: mv.san,
      uci,
      from: mv.from,
      to: mv.to,
      fenBefore,
      fenAfter,
      classification: cls.classification,
      evalBefore,
      evalAfter,
      winProbBefore: cls.winProbBefore,
      winProbAfter: cls.winProbAfter,
      winProbLoss: cls.winProbLoss,
      bestMoveUci,
      bestMoveSan,
      bestLineSan,
      tags: tactics.tags,
      commentary,
      openingName: opening?.name,
      eco: opening?.eco,
    });

    prevClass = cls.classification;
  }

  // Tally counts & accuracy
  const counts = { w: emptyCounts(), b: emptyCounts() };
  const losses = { w: [] as number[], b: [] as number[] };
  const phaseLosses = {
    w: { opening: [] as number[], middlegame: [] as number[], endgame: [] as number[] },
    b: { opening: [] as number[], middlegame: [] as number[], endgame: [] as number[] },
  };
  const keyMoments: number[] = [];

  for (const rm of reviewedMoves) {
    counts[rm.color][rm.classification]++;
    losses[rm.color].push(rm.winProbLoss);

    if (rm.moveNumber <= 10) phaseLosses[rm.color].opening.push(rm.winProbLoss);
    else if (rm.tags.includes('endgame') || rm.moveNumber > 32)
      phaseLosses[rm.color].endgame.push(rm.winProbLoss);
    else phaseLosses[rm.color].middlegame.push(rm.winProbLoss);

    if (['brilliant', 'great', 'blunder', 'miss'].includes(rm.classification)) {
      keyMoments.push(rm.ply);
    }
  }

  const accW = calculateGameAccuracy(losses.w);
  const accB = calculateGameAccuracy(losses.b);

  const buildPhase = (p: {
    opening: number[];
    middlegame: number[];
    endgame: number[];
  }): PhaseGrades => {
    const o = p.opening.length ? calculateGameAccuracy(p.opening) : 100;
    const m = p.middlegame.length ? calculateGameAccuracy(p.middlegame) : o;
    const e = p.endgame.length ? calculateGameAccuracy(p.endgame) : m;
    return {
      opening: { accuracy: o, label: accuracyToGrade(o) },
      middlegame: { accuracy: m, label: accuracyToGrade(m) },
      endgame: { accuracy: e, label: accuracyToGrade(e) },
    };
  };

  const estW = estimateGameRating(accW, blackRating || 1500);
  const estB = estimateGameRating(accB, whiteRating || 1500);

  return {
    id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    depth,
    whiteName,
    blackName,
    whiteRating,
    blackRating,
    result,
    pgn: opts.pgn,
    openingName: lastOpeningName,
    eco: lastEco,
    moves: reviewedMoves,
    accuracy: { w: accW, b: accB },
    estimatedRating: { w: estW, b: estB },
    counts,
    phases: { w: buildPhase(phaseLosses.w), b: buildPhase(phaseLosses.b) },
    keyMoments,
    summary: `${whiteName} played with ${accW}% accuracy (~${estW}) and ${blackName} with ${accB}% accuracy (~${estB}) in the ${lastOpeningName}.`,
  };
}
