import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Puzzle,
  Flame,
  Lightbulb,
  ChevronRight,
  Timer,
  CheckCircle2,
  XCircle,
  Trophy,
  RotateCcw,
} from 'lucide-react';
import { VERIFIED_PUZZLES, PUZZLE_THEMES } from '../data/puzzles';
import { useApp } from '../context/AppContext';
import { ChessBoard } from '../components/board/ChessBoard';
import { soundEngine } from '../services/sound';
import { Arrow, PuzzleItem } from '../types';

type Mode = 'rated' | 'rush3' | 'rush5' | 'survival';

export const PuzzlesPage: React.FC = () => {
  const { settings, progress, updateProgress } = useApp();

  const [mode, setMode] = useState<Mode>('rated');
  const [themeFilter, setThemeFilter] = useState<string>('All');
  const [index, setIndex] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [fen, setFen] = useState('');
  const [status, setStatus] = useState<'playing' | 'correct' | 'wrong'>('playing');
  const [hintArrow, setHintArrow] = useState<Arrow[]>([]);
  const [message, setMessage] = useState('');

  // Rush state
  const [rushActive, setRushActive] = useState(false);
  const [rushScore, setRushScore] = useState(0);
  const rushScoreRef = useRef(0);
  rushScoreRef.current = rushScore;
  const [rushStrikes, setRushStrikes] = useState(0);
  const [rushTimeLeft, setRushTimeLeft] = useState(180);
  const [rushOver, setRushOver] = useState(false);

  const pool: PuzzleItem[] = useMemo(() => {
    const filtered =
      themeFilter === 'All'
        ? VERIFIED_PUZZLES
        : VERIFIED_PUZZLES.filter((p) => p.themes.includes(themeFilter));
    return filtered.length > 0 ? filtered : VERIFIED_PUZZLES;
  }, [themeFilter]);

  const currentPuzzle = pool[index % pool.length];

  useEffect(() => {
    if (!currentPuzzle) return;
    setFen(currentPuzzle.fen);
    setStepIdx(0);
    setStatus('playing');
    setHintArrow([]);
    setMessage(
      `Find the best move for ${currentPuzzle.fen.split(' ')[1] === 'w' ? 'White' : 'Black'}!`
    );
  }, [currentPuzzle, index]);

  // Rush timer — uses ref so solving puzzles NEVER resets the 1-second tick!
  useEffect(() => {
    if (!rushActive || mode === 'survival' || rushOver) return;
    const t = setInterval(() => {
      setRushTimeLeft((prev) => {
        if (prev <= 1) {
          endRush(rushScoreRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [rushActive, mode, rushOver]);

  const endRush = (finalScore: number) => {
    setRushActive(false);
    setRushOver(true);
    soundEngine.play('game-end');
    updateProgress((p) => ({
      ...p,
      bestRush3m: mode === 'rush3' ? Math.max(p.bestRush3m, finalScore) : p.bestRush3m,
      bestRush5m: mode === 'rush5' ? Math.max(p.bestRush5m, finalScore) : p.bestRush5m,
      bestRushSurvival: mode === 'survival' ? Math.max(p.bestRushSurvival, finalScore) : p.bestRushSurvival,
    }));
  };

  const startRush = (m: Mode) => {
    setMode(m);
    setRushScore(0);
    setRushStrikes(0);
    setRushOver(false);
    setRushTimeLeft(m === 'rush3' ? 180 : 300);
    setRushActive(m !== 'rated');
    setIndex(Math.floor(Math.random() * pool.length));
  };

  const handleMove = (m: { from: string; to: string; promotion?: string }) => {
    if (status === 'correct' || rushOver) return false;
    const expected = currentPuzzle.solution[stepIdx];
    const played = `${m.from}${m.to}${m.promotion || ''}`;
    const matches =
      played.toLowerCase() === expected.toLowerCase() ||
      (expected.length === 5 && played.startsWith(expected.slice(0, 4)));

    if (!matches) {
      soundEngine.play('puzzle-bad');
      setStatus('wrong');
      setMessage(`Not quite! ${currentPuzzle.hint}`);
      if (mode === 'rated') {
        updateProgress((p) => ({
          ...p,
          puzzleStreak: 0,
          puzzleRating: Math.max(400, p.puzzleRating - 12),
        }));
      } else {
        const nextStrikes = rushStrikes + 1;
        setRushStrikes(nextStrikes);
        if (nextStrikes >= 3) endRush(rushScore);
        else setTimeout(() => setIndex((i) => i + 1), 650);
      }
      return false;
    }

    // Play the move
    const c = new Chess(fen);
    try {
      c.move({ from: m.from as any, to: m.to as any, promotion: (m.promotion || 'q') as any });
    } catch {
      return false;
    }
    const afterFen = c.fen();
    setFen(afterFen);
    setHintArrow([]);

    // Check if there is an opponent auto-reply
    if (stepIdx + 1 < currentPuzzle.solution.length) {
      soundEngine.play('move');
      const reply = currentPuzzle.solution[stepIdx + 1];
      setTimeout(() => {
        try {
          c.move({ from: reply.slice(0, 2) as any, to: reply.slice(2, 4) as any, promotion: 'q' });
          setFen(c.fen());
          setStepIdx(stepIdx + 2);
        } catch {}
      }, 320);
      return true;
    }

    // Solved!
    soundEngine.play('puzzle-good');
    setStatus('correct');
    setMessage(currentPuzzle.explanation);

    if (mode === 'rated') {
      updateProgress((p) => {
        const nextStreak = p.puzzleStreak + 1;
        return {
          ...p,
          puzzlesSolved: p.puzzlesSolved + 1,
          puzzleStreak: nextStreak,
          bestPuzzleStreak: Math.max(p.bestPuzzleStreak, nextStreak),
          puzzleRating: p.puzzleRating + 14,
        };
      });
    } else {
      const nextScore = rushScore + 1;
      setRushScore(nextScore);
      updateProgress((p) => ({ ...p, puzzlesSolved: p.puzzlesSolved + 1 }));
      setTimeout(() => setIndex((i) => i + 1), 500);
    }
    return true;
  };

  const showHint = () => {
    const exp = currentPuzzle.solution[stepIdx];
    if (exp && exp.length >= 4) {
      setHintArrow([{ from: exp.slice(0, 2), to: exp.slice(2, 4), color: '#81b64c' }]);
      setMessage(currentPuzzle.hint);
    }
  };

  const sideToMove = (currentPuzzle.fen.split(' ')[1] === 'b' ? 'b' : 'w') as 'w' | 'b';

  return (
    <div className="max-w-7xl mx-auto p-3 sm:p-5 lg:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-black flex items-center gap-2.5">
          <Puzzle className="w-7 h-7 text-amber-400" /> Puzzles & Rush
        </h1>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'rated', label: 'Rated Puzzles' },
            { id: 'rush3', label: 'Rush 3m' },
            { id: 'rush5', label: 'Rush 5m' },
            { id: 'survival', label: 'Survival' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => startRush(m.id as Mode)}
              className={`px-3.5 py-2 rounded-lg text-xs font-extrabold border transition-colors ${
                mode === m.id
                  ? 'bg-[#81b64c] border-[#81b64c] text-white'
                  : 'bg-[var(--bg-surface)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 max-w-[640px] mx-auto w-full">
          <ChessBoard
            fen={fen || currentPuzzle.fen}
            orientation={sideToMove}
            settings={settings}
            interactive={!rushOver && status !== 'correct'}
            allowedColor={sideToMove}
            arrows={hintArrow}
            onMove={handleMove}
          />
        </div>

        <div className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl shadow-xl p-5 space-y-5">
          {/* Stats Bar */}
          {mode === 'rated' ? (
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-[var(--bg-card)] rounded-xl p-3 border border-[var(--border-color)]">
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Rating</div>
                <div className="text-xl font-black text-[#81b64c]">{progress.puzzleRating}</div>
              </div>
              <div className="bg-[var(--bg-card)] rounded-xl p-3 border border-[var(--border-color)]">
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Streak</div>
                <div className="text-xl font-black text-orange-400 flex items-center justify-center gap-1">
                  <Flame className="w-4 h-4" /> {progress.puzzleStreak}
                </div>
              </div>
              <div className="bg-[var(--bg-card)] rounded-xl p-3 border border-[var(--border-color)]">
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Solved</div>
                <div className="text-xl font-black">{progress.puzzlesSolved}</div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-[var(--bg-card)] rounded-xl p-3 border border-[var(--border-color)]">
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Score</div>
                <div className="text-2xl font-black text-[#81b64c]">{rushScore}</div>
              </div>
              <div className="bg-[var(--bg-card)] rounded-xl p-3 border border-[var(--border-color)]">
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Strikes</div>
                <div className="text-xl font-black text-red-400">{'✕'.repeat(rushStrikes)}{'○'.repeat(Math.max(0, 3 - rushStrikes))}</div>
              </div>
              <div className="bg-[var(--bg-card)] rounded-xl p-3 border border-[var(--border-color)]">
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  {mode === 'survival' ? 'Best' : 'Time'}
                </div>
                <div className="text-xl font-black font-mono flex items-center justify-center gap-1">
                  {mode === 'survival' ? (
                    <>
                      <Trophy className="w-4 h-4 text-amber-400" /> {progress.bestRushSurvival}
                    </>
                  ) : (
                    <>
                      <Timer className="w-4 h-4" />
                      {Math.floor(rushTimeLeft / 60)}:{String(rushTimeLeft % 60).padStart(2, '0')}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Puzzle Info & Feedback */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-lg">{currentPuzzle.title}</h2>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-[var(--bg-panel)] text-amber-400">
                {currentPuzzle.rating}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {currentPuzzle.themes.map((t) => (
                <span key={t} className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-muted)]">
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div
            className={`p-4 rounded-xl border text-sm font-semibold flex items-start gap-3 ${
              status === 'correct'
                ? 'bg-[#81b64c]/20 border-[#81b64c]/50 text-[#d8f3b5]'
                : status === 'wrong'
                ? 'bg-red-500/15 border-red-500/40 text-red-200'
                : 'bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-primary)]'
            }`}
          >
            {status === 'correct' ? (
              <CheckCircle2 className="w-5 h-5 text-[#81b64c] shrink-0 mt-0.5" />
            ) : status === 'wrong' ? (
              <XCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            ) : null}
            <span>{rushOver ? `Rush finished! Final score: ${rushScore}` : message}</span>
          </div>

          {/* Theme Filter (Rated) */}
          {mode === 'rated' && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--text-muted)]">Filter by Theme</label>
              <select
                value={themeFilter}
                onChange={(e) => {
                  setThemeFilter(e.target.value);
                  setIndex(0);
                }}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-color)] text-sm font-bold"
              >
                <option value="All">All Themes ({VERIFIED_PUZZLES.length})</option>
                {PUZZLE_THEMES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            {rushOver ? (
              <button onClick={() => startRush(mode)} className="col-span-2 btn-cb-green py-3 text-sm flex items-center justify-center gap-2">
                <RotateCcw className="w-4 h-4" /> Play Again
              </button>
            ) : (
              <>
                <button onClick={showHint} className="btn-cb-secondary py-3 text-sm flex items-center justify-center gap-2">
                  <Lightbulb className="w-4 h-4 text-amber-400" /> Hint
                </button>
                <button
                  onClick={() => setIndex((i) => i + 1)}
                  className="btn-cb-green py-3 text-sm flex items-center justify-center gap-2"
                >
                  Next Puzzle <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
