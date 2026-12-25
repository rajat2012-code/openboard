import { EngineLine, EvalScore } from '../types';

export interface AnalysisOptions {
  fen: string;
  depth?: number;
  moveTimeMs?: number;
  multipv?: number;
  skillLevel?: number;
  onUpdate?: (lines: EngineLine[]) => void;
}

export interface AnalysisResult {
  bestMove: string;
  lines: EngineLine[];
}

function parseInfoLine(line: string, turn: 'w' | 'b'): EngineLine | null {
  if (!line.startsWith('info ')) return null;
  const pvIdx = line.indexOf(' pv ');
  if (pvIdx === -1) return null;

  const depthMatch = line.match(/\bdepth (\d+)/);
  const multipvMatch = line.match(/\bmultipv (\d+)/);
  const cpMatch = line.match(/\bscore cp (-?\d+)/);
  const mateMatch = line.match(/\bscore mate (-?\d+)/);

  let score: EvalScore = { type: 'cp', value: 0 };
  const sign = turn === 'w' ? 1 : -1; // Convert UCI side-to-move score to White's perspective

  if (mateMatch) {
    score = { type: 'mate', value: parseInt(mateMatch[1], 10) * sign };
  } else if (cpMatch) {
    score = { type: 'cp', value: parseInt(cpMatch[1], 10) * sign };
  } else {
    return null;
  }

  const pvStr = line.slice(pvIdx + 4).trim();
  const pv = pvStr ? pvStr.split(/\s+/) : [];

  return {
    multipv: multipvMatch ? parseInt(multipvMatch[1], 10) : 1,
    depth: depthMatch ? parseInt(depthMatch[1], 10) : 0,
    score,
    pv,
  };
}

class StockfishClient {
  private worker: Worker | null = null;
  private ready = false;
  private initPromise: Promise<void> | null = null;
  private messageHandlers = new Set<(line: string) => void>();
  private queue: Promise<any> = Promise.resolve();
  private currentAbort = false;

  async init(): Promise<void> {
    if (this.ready && this.worker) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise<void>((resolve, reject) => {
      try {
        // Use stockfish.js (pure JS/asm.js + optional wasm fallback) — zero COOP/COEP needed
        const worker = new Worker('/engine/stockfish.js');
        this.worker = worker;

        const timeout = setTimeout(() => {
          resolve(); // avoid permanent hang
        }, 12000);

        const onMsg = (e: MessageEvent) => {
          const text = typeof e.data === 'string' ? e.data : String(e.data || '');
          if (text.includes('uciok')) {
            worker.postMessage('isready');
          } else if (text.includes('readyok')) {
            this.ready = true;
            clearTimeout(timeout);
            resolve();
          }
          for (const h of this.messageHandlers) {
            h(text);
          }
        };

        worker.onmessage = onMsg;
        worker.onerror = (err) => {
          clearTimeout(timeout);
          console.warn('[Stockfish] Worker error:', err);
          reject(err);
        };

        worker.postMessage('uci');
      } catch (err) {
        reject(err);
      }
    });

    return this.initPromise;
  }

  private send(cmd: string) {
    this.worker?.postMessage(cmd);
  }

  stop() {
    this.currentAbort = true;
    this.send('stop');
  }

  async analyze(opts: AnalysisOptions): Promise<AnalysisResult> {
    const task = async (): Promise<AnalysisResult> => {
      await this.init();
      this.currentAbort = false;

      const multipv = Math.max(1, Math.min(5, opts.multipv ?? 1));
      const depth = opts.depth ?? 12;
      const moveTimeMs = opts.moveTimeMs;
      const turn: 'w' | 'b' = opts.fen.split(' ')[1] === 'b' ? 'b' : 'w';

      const linesMap = new Map<number, EngineLine>();

      this.send('stop');
      this.send(`setoption name MultiPV value ${multipv}`);
      if (typeof opts.skillLevel === 'number') {
        this.send(`setoption name Skill Level value ${Math.max(0, Math.min(20, Math.round(opts.skillLevel)))}`);
      } else {
        this.send('setoption name Skill Level value 20');
      }
      this.send(`position fen ${opts.fen}`);

      return new Promise<AnalysisResult>((resolve) => {
        let finished = false;
        const safetyTimer = setTimeout(() => {
          if (!finished) {
            this.send('stop');
            done(linesMap.get(1)?.pv[0] || '');
          }
        }, (moveTimeMs || 6000) + 5000);

        const done = (bestMove: string) => {
          if (finished) return;
          finished = true;
          clearTimeout(safetyTimer);
          this.messageHandlers.delete(handler);
          const sorted = Array.from(linesMap.values()).sort((a, b) => a.multipv - b.multipv);
          resolve({
            bestMove: bestMove && bestMove !== '(none)' ? bestMove : sorted[0]?.pv[0] || '',
            lines: sorted,
          });
        };

        const handler = (text: string) => {
          if (text.startsWith('info ')) {
            const parsed = parseInfoLine(text, turn);
            if (parsed) {
              const prev = linesMap.get(parsed.multipv);
              if (!prev || parsed.depth >= prev.depth) {
                linesMap.set(parsed.multipv, parsed);
                if (opts.onUpdate && !this.currentAbort) {
                  opts.onUpdate(Array.from(linesMap.values()).sort((a, b) => a.multipv - b.multipv));
                }
              }
            }
          } else if (text.startsWith('bestmove ')) {
            const bm = text.split(/\s+/)[1] || '';
            done(bm);
          }
        };

        this.messageHandlers.add(handler);
        if (moveTimeMs && moveTimeMs > 0) {
          this.send(`go movetime ${Math.round(moveTimeMs)}`);
        } else {
          this.send(`go depth ${depth}`);
        }
      });
    };

    const next = this.queue.then(task, task);
    this.queue = next.catch(() => {});
    return next;
  }

  terminate() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = false;
    this.initPromise = null;
  }
}

export { StockfishClient };

// Separate dedicated singleton instances so live analysis & bot/review don't fight
export const enginePool = {
  analysis: new StockfishClient(),
  bot: new StockfishClient(),
  review: new StockfishClient(),
};

// Parallel review worker pool for 4x–8x faster full-game reviews
const reviewWorkers: StockfishClient[] = [];
export function getReviewWorkerPool(size = 3): StockfishClient[] {
  const target = Math.max(1, Math.min(4, size));
  while (reviewWorkers.length < target) {
    reviewWorkers.push(new StockfishClient());
  }
  return reviewWorkers.slice(0, target);
}

export function formatEvalScore(score: EvalScore): string {
  if (score.type === 'mate') {
    const abs = Math.abs(score.value);
    return score.value >= 0 ? `M${abs}` : `-M${abs}`;
  }
  const pawns = score.value / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return pawns > 0 ? `+${pawns.toFixed(1)}` : pawns.toFixed(1);
}

export function evalToWhitePercent(score: EvalScore): number {
  if (score.type === 'mate') {
    return score.value > 0 ? 97 : 3;
  }
  // Smooth sigmoid mapping centipawns -> bar height [3..97]
  const win = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * score.value)) - 1);
  return Math.max(3, Math.min(97, win));
}
