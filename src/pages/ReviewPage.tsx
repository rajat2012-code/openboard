import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Chess } from 'chess.js';
import {
  Area,
  AreaChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  YAxis,
} from 'recharts';
import {
  SearchCheck,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
  FlipVertical2,
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  Target,
  Upload,
  Eye,
  Zap,
  Award,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ChessBoard } from '../components/board/ChessBoard';
import { EvalBar } from '../components/board/EvalBar';
import { PlayerBar } from '../components/board/PlayerBar';
import { ClassificationBadge } from '../components/board/ClassificationBadge';
import { BotAvatar } from '../components/bots/BotAvatar';
import { BOTS } from '../data/bots';
import { CLASSIFICATION_META, CLASSIFICATION_ORDER } from '../data/themes';
import { runFullGameReview, ReviewProgress } from '../engine/reviewPipeline';
import { dbSaveReview } from '../services/storage';
import { soundEngine } from '../services/sound';
import { Arrow, GameReviewResult, PieceColor } from '../types';
import { formatEvalScore } from '../engine/stockfishWorker';
import { renderFigurineSan } from '../utils/figurine';
import { scoreToCp } from '../engine/classifier';

const SAMPLE_PGN = `[Event "Evans Gambit Showcase"]
[White "OpenBoard Demo"]
[Black "Challenger"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d6 8. cxd4 Bb6 9. Nc3 Bg4 10. Qa4 Bd7 11. Qb3 Na5 12. Bxf7+ Kf8 13. Qc2 Kxf7 14. e5`;

export const ReviewPage: React.FC = () => {
  const location = useLocation();
  const navState = (location.state as any) || {};
  const { settings, connectedAccount, savedGames, updateProgress, notify, focusMode, toggleFocusMode } = useApp();

  const coach = BOTS[0]; // Coach Elena persona inside Review speech bubble

  const [pgnInput, setPgnInput] = useState<string>(navState.pgn || '');
  const [depth, setDepth] = useState<number>(10);
  const [review, setReview] = useState<GameReviewResult | null>(null);
  const [reviewTimeSec, setReviewTimeSec] = useState<number>(0);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<ReviewProgress | null>(null);
  const [currentPly, setCurrentPly] = useState<number>(0);
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [tab, setTab] = useState<'review' | 'moves' | 'retry'>('review');
  const [showBestArrow, setShowBestArrow] = useState(true);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const [retryState, setRetryState] = useState<{ status: 'idle' | 'wrong' | 'solved'; message: string }>({
    status: 'idle',
    message: '',
  });
  const cancelRef = useRef(false);

  const startReview = async (
    rawPgn: string,
    meta?: { whiteName?: string; blackName?: string; whiteRating?: number; blackRating?: number; result?: string }
  ) => {
    if (!rawPgn.trim()) {
      notify('Paste a PGN or pick a game first.', 'warning');
      return;
    }
    try {
      const test = new Chess();
      test.loadPgn(rawPgn);
      if (test.history().length === 0) throw new Error('No moves found in PGN.');
    } catch (err: any) {
      notify(err?.message || 'Invalid PGN format.', 'warning');
      return;
    }

    cancelRef.current = false;
    setRunning(true);
    setReview(null);
    setProgress({ current: 0, total: 1, percent: 5, currentSan: 'Starting turbo engine…' });
    setTab('review');
    const t0 = performance.now();

    try {
      const res = await runFullGameReview({
        pgn: rawPgn,
        depth,
        whiteName: meta?.whiteName,
        blackName: meta?.blackName,
        whiteRating: meta?.whiteRating,
        blackRating: meta?.blackRating,
        result: meta?.result,
        onProgress: (p) => setProgress(p),
        shouldCancel: () => cancelRef.current,
      });
      const elapsed = Number(((performance.now() - t0) / 1000).toFixed(1));
      setReviewTimeSec(elapsed);
      setReview(res);
      setCurrentPly(res.moves.length > 0 ? 1 : 0);
      await dbSaveReview(res);
      updateProgress((prev) => ({
        ...prev,
        reviewsRun: prev.reviewsRun + 1,
        brilliantsFound: prev.brilliantsFound + res.counts.w.brilliant + res.counts.b.brilliant,
        greatsFound: prev.greatsFound + res.counts.w.great + res.counts.b.great,
      }));
      soundEngine.play('puzzle-good');
      notify(`Game Review done in ${elapsed}s! (${res.accuracy.w}% vs ${res.accuracy.b}%)`, 'success');
    } catch (err: any) {
      if (err?.message !== 'CANCELLED') {
        notify(err?.message || 'Review failed.', 'warning');
      }
    } finally {
      setRunning(false);
    }
  };

  // Auto-start if navigated from a game with PGN
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (navState.pgn && !autoStartedRef.current) {
      autoStartedRef.current = true;
      setPgnInput(navState.pgn);
      startReview(navState.pgn, navState);
    }
  }, [navState.pgn]);

  // Keyboard nav + Spacebar toggles auto-play
  useEffect(() => {
    if (!review) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'TEXTAREA' || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowLeft') {
        setAutoPlaying(false);
        setCurrentPly((p) => Math.max(0, p - 1));
      } else if (e.key === 'ArrowRight') {
        setAutoPlaying(false);
        setCurrentPly((p) => Math.min(review.moves.length, p + 1));
      } else if (e.key === 'Home') {
        setAutoPlaying(false);
        setCurrentPly(0);
      } else if (e.key === 'End') {
        setAutoPlaying(false);
        setCurrentPly(review.moves.length);
      } else if (e.key === ' ') {
        e.preventDefault();
        setAutoPlaying((prev) => {
          if (!prev && currentPly >= review.moves.length) setCurrentPly(0);
          return !prev;
        });
      } else if (e.key === 'f' || e.key === 'F') setOrientation((o) => (o === 'w' ? 'b' : 'w'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [review, currentPly]);

  // Continuous Auto-Play with comfortable 1.4s pause between moves so every move is easy to absorb
  useEffect(() => {
    if (!autoPlaying || !review) return;
    if (currentPly >= review.moves.length) {
      setAutoPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setCurrentPly((p) => {
        const next = Math.min(review.moves.length, p + 1);
        const mv = review.moves[next - 1];
        if (mv) {
          if (mv.san.includes('#') || mv.san.includes('+')) soundEngine.play('check');
          else if (mv.san.includes('x')) soundEngine.play('capture');
          else if (mv.san === 'O-O' || mv.san === 'O-O-O') soundEngine.play('castle');
          else soundEngine.play('move');
        }
        if (next >= review.moves.length) setAutoPlaying(false);
        return next;
      });
    }, 1400);
    return () => clearTimeout(timer);
  }, [autoPlaying, review, currentPly]);

  const activeMove = review && currentPly > 0 ? review.moves[currentPly - 1] : null;
  const displayFen =
    tab === 'retry' && activeMove && retryState.status !== 'solved'
      ? activeMove.fenBefore
      : activeMove?.fenAfter || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const arrows: Arrow[] = useMemo(() => {
    if (!activeMove || !showBestArrow) return [];
    if (tab === 'retry' && retryState.status !== 'solved') return [];
    if (tab === 'retry' && retryState.status === 'solved' && activeMove.bestMoveUci.length >= 4) {
      return [
        {
          from: activeMove.bestMoveUci.slice(0, 2),
          to: activeMove.bestMoveUci.slice(2, 4),
          color: '#81b64c',
        },
      ];
    }
    if (activeMove.bestMoveUci && activeMove.bestMoveUci.length >= 4 && activeMove.bestMoveUci !== activeMove.uci) {
      return [
        {
          from: activeMove.bestMoveUci.slice(0, 2),
          to: activeMove.bestMoveUci.slice(2, 4),
          color: '#81b64c',
        },
      ];
    }
    return [];
  }, [activeMove, showBestArrow, tab, retryState.status]);

  const chartData = useMemo(() => {
    if (!review) return [];
    return [
      { ply: 0, label: 'Start', cp: 0.28 },
      ...review.moves.map((m) => ({
        ply: m.ply,
        label: `${m.moveNumber}.${m.color === 'b' ? '..' : ''} ${m.san}`,
        cp: Math.max(-10, Math.min(10, scoreToCp(m.evalAfter) / 100)),
        evalText: formatEvalScore(m.evalAfter),
      })),
    ];
  }, [review]);

  const mistakePlies = useMemo(() => {
    if (!review) return [];
    return review.moves.filter((m) => ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(m.classification));
  }, [review]);

  const handleRetryMove = (m: { from: string; to: string; promotion?: string }) => {
    if (!activeMove) return false;
    const uci = `${m.from}${m.to}${m.promotion || ''}`;
    if (uci.slice(0, 4) === activeMove.bestMoveUci.slice(0, 4)) {
      soundEngine.play('puzzle-good');
      setRetryState({ status: 'solved', message: `Nice! ${activeMove.bestMoveSan} was the best move!` });
    } else {
      soundEngine.play('puzzle-bad');
      setRetryState({
        status: 'wrong',
        message: `Not quite — find a stronger move than ${activeMove.san}.`,
      });
    }
    return false;
  };

  const jumpNextMistake = () => {
    if (mistakePlies.length === 0) return;
    const curIdx = mistakePlies.findIndex((m) => m.ply === currentPly);
    const next = mistakePlies[(curIdx + 1) % mistakePlies.length];
    setCurrentPly(next.ply);
    setRetryState({ status: 'idle', message: '' });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPgnInput(String(reader.result || ''));
    reader.readAsText(file);
  };

  // === IMPORT / EMPTY SCREEN ===
  if (!review && !running) {
    return (
      <div className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
        <div>
          <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
            <SearchCheck className="w-8 h-8 text-[#81b64c]" /> Game Review
            <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#81b64c]/20 text-[#81b64c] border border-[#81b64c]/30 inline-flex items-center gap-1">
              <Zap className="w-3.5 h-3.5" /> Turbo Multi-Core • Unlimited Free
            </span>
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Now powered by a parallel Stockfish worker pool — up to 6–8× faster reviews with all 10 move icons.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-base">Paste PGN</h2>
              <label className="text-xs font-bold text-[#81b64c] hover:underline flex items-center gap-1 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Upload .pgn
                <input type="file" accept=".pgn,.txt" className="hidden" onChange={handleFileUpload} />
              </label>
            </div>
            <textarea
              rows={8}
              value={pgnInput}
              onChange={(e) => setPgnInput(e.target.value)}
              placeholder="[Event ...]&#10;1. e4 e5 2. Nf3 Nc6 ..."
              className="w-full p-3.5 rounded-xl bg-[var(--bg-panel)] border border-[var(--border-color)] font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#81b64c]"
            />

            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="text-[var(--text-muted)]">Speed / Depth:</span>
              {[
                { d: 8, label: 'Lightning (8)' },
                { d: 10, label: 'Fast (10)' },
                { d: 13, label: 'Balanced (13)' },
                { d: 16, label: 'Deep (16)' },
              ].map((opt) => (
                <button
                  key={opt.d}
                  onClick={() => setDepth(opt.d)}
                  className={`px-2.5 py-1.5 rounded-lg border ${
                    depth === opt.d
                      ? 'bg-[#81b64c]/20 border-[#81b64c] text-[#81b64c]'
                      : 'bg-[var(--bg-card)] border-[var(--border-color)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => startReview(pgnInput)}
                className="flex-1 btn-cb-green py-3.5 text-sm flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" /> Review Game Free
              </button>
              <button
                onClick={() => {
                  setPgnInput(SAMPLE_PGN);
                  startReview(SAMPLE_PGN, { whiteName: 'OpenBoard Demo', blackName: 'Challenger', result: '1-0' });
                }}
                className="btn-cb-secondary px-4 py-3.5 text-sm"
              >
                Try Demo Game
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-3">
            <h2 className="font-extrabold text-base">Pick a Recent Game</h2>
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {connectedAccount?.recentGames?.slice(0, 12).map((g, i) => (
                <button
                  key={g.url || i}
                  onClick={() =>
                    g.pgn &&
                    startReview(g.pgn, {
                      whiteName: g.white.username,
                      blackName: g.black.username,
                      whiteRating: g.white.rating,
                      blackRating: g.black.rating,
                    })
                  }
                  className="w-full p-3 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-left transition-colors"
                >
                  <div className="text-xs font-extrabold truncate">
                    {g.white.username} ({g.white.rating}) vs {g.black.username} ({g.black.rating})
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {g.time_class} • {new Date(g.end_time * 1000).toLocaleDateString()}
                  </div>
                </button>
              ))}
              {savedGames.slice(0, 10).map((g) => (
                <button
                  key={g.id}
                  onClick={() =>
                    startReview(g.pgn, {
                      whiteName: g.whiteName,
                      blackName: g.blackName,
                      whiteRating: g.whiteRating,
                      blackRating: g.blackRating,
                      result: g.result,
                    })
                  }
                  className="w-full p-3 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] text-left transition-colors"
                >
                  <div className="text-xs font-extrabold truncate">
                    {g.whiteName} vs {g.blackName}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {g.source} • {g.result} • {new Date(g.date).toLocaleDateString()}
                  </div>
                </button>
              ))}
              {!connectedAccount?.recentGames?.length && savedGames.length === 0 && (
                <div className="text-xs text-[var(--text-muted)] py-8 text-center">
                  Play a game or connect your Chess.com username to pick games here.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // === ANALYZING PROGRESS SCREEN ===
  if (running) {
    return (
      <div className="max-w-lg mx-auto p-6 mt-16 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl shadow-2xl text-center space-y-5">
        <Loader2 className="w-12 h-12 text-[#81b64c] animate-spin mx-auto" />
        <div>
          <h2 className="text-2xl font-black">Reviewing Game…</h2>
          <p className="text-xs text-[var(--text-muted)] mt-1 flex items-center justify-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-[#81b64c]" /> Parallel Stockfish (Depth {depth}) • {progress?.percent || 5}%
          </p>
        </div>
        <div className="w-full h-3 bg-[var(--bg-panel)] rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#769656] to-[#96c95b] transition-all duration-150"
            style={{ width: `${progress?.percent || 5}%` }}
          />
        </div>
        <div className="text-[11px] font-mono text-[var(--text-muted)]">
          Move {progress?.current || 0} / {progress?.total || '?'} {progress?.currentSan ? `(${progress.currentSan})` : ''}
        </div>
        <button
          onClick={() => {
            cancelRef.current = true;
            setRunning(false);
          }}
          className="btn-cb-secondary px-5 py-2 text-xs"
        >
          Cancel
        </button>
      </div>
    );
  }

  if (!review) return null;

  const movePairs = [];
  for (let i = 0; i < review.moves.length; i += 2) {
    movePairs.push({ n: Math.floor(i / 2) + 1, w: review.moves[i], b: review.moves[i + 1] });
  }

  return (
    <div
      className={
        focusMode
          ? 'h-screen w-full flex flex-col px-4 py-2 overflow-hidden bg-[#1e1d1a]'
          : 'max-w-7xl mx-auto p-3 sm:p-5 lg:p-6'
      }
    >
      {/* Slim Top Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 shrink-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setReview(null)}
            className="btn-cb-secondary px-3 py-1.5 text-xs flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> New Review
          </button>
          <span className="text-xs font-bold text-[var(--text-secondary)]">
            <span className="text-[#a88865] font-mono mr-1">{review.eco}</span>
            {review.openingName}
          </span>
          {reviewTimeSec > 0 && (
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#81b64c]/15 text-[#81b64c] flex items-center gap-1">
              <Zap className="w-3 h-3" /> {reviewTimeSec}s • Depth {review.depth}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleFocusMode}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${
              focusMode
                ? 'bg-[#81b64c]/20 border-[#81b64c] text-[#81b64c]'
                : 'bg-[var(--bg-surface)] border-[var(--border-color)]'
            }`}
            title="Toggle distraction-free Focus Mode"
          >
            {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {focusMode ? 'Exit Focus' : 'Focus'}
          </button>
          <button
            onClick={() => setShowBestArrow((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${
              showBestArrow
                ? 'bg-[#81b64c]/20 border-[#81b64c] text-[#81b64c]'
                : 'bg-[var(--bg-surface)] border-[var(--border-color)]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" /> Best Arrow
          </button>
        </div>
      </div>

      <div
        className={
          focusMode
            ? 'flex-1 min-h-0 flex items-center justify-center gap-4 w-full'
            : 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'
        }
      >
        {/* Board + Eval Bar */}
        <div
          className={
            focusMode
              ? 'flex flex-col gap-1 shrink-0'
              : 'lg:col-span-7 flex flex-col gap-1 max-w-[660px] mx-auto w-full'
          }
          style={
            focusMode
              ? { width: 'min(calc(100vh - 152px), calc(100vw - 410px))' }
              : undefined
          }
        >
          <PlayerBar
            name={orientation === 'w' ? review.blackName : review.whiteName}
            rating={orientation === 'w' ? review.blackRating : review.whiteRating}
            color={orientation === 'w' ? 'b' : 'w'}
            fen={displayFen}
            pieceSet={settings.pieceSet}
          />
          <div className="flex items-stretch gap-2">
            <EvalBar
              score={activeMove?.evalAfter || { type: 'cp', value: 28 }}
              orientation={orientation}
            />
            <div className="flex-1 min-w-0">
              <ChessBoard
                fen={displayFen}
                orientation={orientation}
                settings={settings}
                interactive={tab === 'retry' && retryState.status !== 'solved'}
                allowedColor={tab === 'retry' && activeMove ? activeMove.color : 'none'}
                lastMove={
                  activeMove && (tab !== 'retry' || retryState.status === 'solved')
                    ? { from: activeMove.from, to: activeMove.to }
                    : null
                }
                moveBadge={
                  activeMove && tab !== 'retry'
                    ? { square: activeMove.to, classification: activeMove.classification }
                    : null
                }
                arrows={arrows}
                onMove={tab === 'retry' ? handleRetryMove : undefined}
              />
            </div>
          </div>
          <PlayerBar
            name={orientation === 'w' ? review.whiteName : review.blackName}
            rating={orientation === 'w' ? review.whiteRating : review.blackRating}
            color={orientation}
            fen={displayFen}
            pieceSet={settings.pieceSet}
          />
        </div>

        {/* Authentic Game Review Sidebar Panel */}
        <div
          className={
            focusMode
              ? 'w-[355px] shrink-0 bg-[#262522] border border-white/10 rounded-xl shadow-2xl overflow-hidden flex flex-col h-[calc(100vh-70px)]'
              : 'lg:col-span-5 bg-[#262522] border border-white/10 rounded-xl shadow-2xl overflow-hidden flex flex-col h-[640px] lg:h-[710px]'
          }
        >
          {/* Header Tabs */}
          <div className="grid grid-cols-3 bg-[#21201d] border-b border-white/10 text-xs font-extrabold">
            {[
              { id: 'review', label: 'Game Review' },
              { id: 'moves', label: 'Moves' },
              { id: 'retry', label: `Retry (${mistakePlies.length})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id as any);
                  setRetryState({ status: 'idle', message: '' });
                  if (t.id === 'retry' && mistakePlies.length > 0) {
                    setCurrentPly(mistakePlies[0].ply);
                  }
                }}
                className={`py-3 border-b-2 transition-colors ${
                  tab === t.id
                    ? 'border-[#81b64c] text-white bg-[#262522]'
                    : 'border-transparent text-[#989795] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Dual Coach Speech Bubbles (matching Play Coach UI) */}
          <div className="p-3.5 bg-[#262522] border-b border-white/10">
            <div className="flex items-start gap-3">
              <BotAvatar bot={coach} size="lg" className="rounded-lg shadow-lg" />
              <div className="flex-1 min-w-0 space-y-2">
                {activeMove ? (
                  <>
                    {/* Top Bubble: Classification + Eval */}
                    <div className="relative bg-white text-[#262421] rounded-lg px-3 py-2 shadow-md">
                      <div className="absolute -left-1.5 top-3 w-3 h-3 bg-white rotate-45" />
                      <div className="relative flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ClassificationBadge classification={activeMove.classification} size="sm" />
                          <span className="font-black text-[13px] truncate">
                            {activeMove.san} is{' '}
                            <span
                              style={{
                                color:
                                  activeMove.classification === 'inaccuracy'
                                    ? '#a67b00'
                                    : CLASSIFICATION_META[activeMove.classification].bg,
                              }}
                            >
                              {CLASSIFICATION_META[activeMove.classification].label}
                            </span>
                          </span>
                        </div>
                        <span className="text-[11px] font-mono font-black px-1.5 py-0.5 rounded bg-[#262421]/10 text-[#262421] shrink-0">
                          {formatEvalScore(activeMove.evalAfter)}
                        </span>
                      </div>
                    </div>

                    {/* Bottom Bubble: Coaching Takeaway + Best Line / Next Mistake */}
                    <div className="bg-white text-[#262421] rounded-lg px-3 py-2 shadow-md">
                      <p className="text-[12px] font-semibold text-[#3b3936] leading-snug">
                        {tab === 'retry'
                          ? retryState.message ||
                            `Find a better move for ${activeMove.color === 'w' ? 'White' : 'Black'} instead of ${activeMove.san}.`
                          : activeMove.commentary}
                      </p>
                      {tab !== 'retry' &&
                        activeMove.bestLineSan.length > 0 &&
                        activeMove.bestMoveUci !== activeMove.uci && (
                          <div className="pt-1 text-[11px] font-bold text-[#4d702a] truncate">
                            Best: {activeMove.bestLineSan.slice(0, 4).join(' ')}
                          </div>
                        )}
                      {tab === 'retry' && retryState.status === 'solved' && (
                        <button
                          onClick={jumpNextMistake}
                          className="mt-1.5 px-3 py-1 rounded-md text-[11px] font-extrabold bg-[#81b64c] text-white"
                        >
                          Next Mistake →
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="relative bg-white text-[#262421] rounded-lg px-3 py-2 shadow-md">
                    <div className="absolute -left-1.5 top-3 w-3 h-3 bg-white rotate-45" />
                    <div className="relative text-xs font-semibold text-[#3b3936] leading-relaxed">
                      {review.summary} Step through any move or click the graph to see live coaching!
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Main Tab Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {tab === 'review' && (
              <>
                {/* Accuracy Side-by-Side (Classic Chess.com Contrast Pills) */}
                <div className="bg-[#21201d] rounded-xl p-3.5 border border-white/5 space-y-3">
                  <div className="grid grid-cols-3 items-center text-center gap-2">
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold text-[#c3c2be] truncate">{review.whiteName}</div>
                      <div className="mx-auto w-20 py-1.5 rounded-lg bg-[#f2f1ed] text-[#262421] text-2xl font-black shadow">
                        {review.accuracy.w.toFixed(1)}
                      </div>
                    </div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#989795]">
                      Accuracy
                    </div>
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold text-[#c3c2be] truncate">{review.blackName}</div>
                      <div className="mx-auto w-20 py-1.5 rounded-lg bg-[#141311] text-white text-2xl font-black border border-white/15 shadow">
                        {review.accuracy.b.toFixed(1)}
                      </div>
                    </div>
                  </div>

                  {/* Game Rating Row */}
                  <div className="grid grid-cols-3 items-center text-center pt-2 border-t border-white/10">
                    <div className="inline-flex items-center justify-center gap-1 text-sm font-black text-white">
                      <Award className="w-3.5 h-3.5 text-[#81b64c]" /> {review.estimatedRating.w}
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#989795]">
                      Game Rating
                    </div>
                    <div className="inline-flex items-center justify-center gap-1 text-sm font-black text-white">
                      <Award className="w-3.5 h-3.5 text-[#81b64c]" /> {review.estimatedRating.b}
                    </div>
                  </div>
                </div>

                {/* Evaluation Area Graph */}
                <div className="h-28 bg-[#1d1c19] rounded-xl p-2 border border-white/5">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={chartData}
                      onClick={(e: any) => {
                        if (e?.activePayload?.[0]?.payload?.ply !== undefined) {
                          setCurrentPly(e.activePayload[0].payload.ply);
                        }
                      }}
                    >
                      <YAxis domain={[-10, 10]} hide />
                      <ReferenceLine y={0} stroke="rgba(255,255,255,0.22)" />
                      {currentPly > 0 && (
                        <ReferenceLine x={currentPly} stroke="#81b64c" strokeWidth={2} />
                      )}
                      <Tooltip
                        contentStyle={{
                          background: '#21201d',
                          border: '1px solid rgba(255,255,255,0.15)',
                          borderRadius: '8px',
                          fontSize: '11px',
                        }}
                        formatter={(val: any, _n: any, props: any) => [
                          props.payload.evalText || Number(val).toFixed(1),
                          props.payload.label,
                        ]}
                      />
                      <Area
                        type="monotone"
                        dataKey="cp"
                        stroke="#ffffff"
                        strokeWidth={1.5}
                        fill="#ffffff"
                        fillOpacity={0.3}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                {/* All 10 Classifications Matrix */}
                <div className="bg-[#21201d] rounded-xl py-2 px-1 border border-white/5 space-y-0.5">
                  {CLASSIFICATION_ORDER.map((cid) => {
                    const meta = CLASSIFICATION_META[cid];
                    const cw = review.counts.w[cid];
                    const cb = review.counts.b[cid];
                    const hasAny = cw > 0 || cb > 0;
                    return (
                      <div
                        key={cid}
                        className={`grid grid-cols-12 items-center text-xs px-2.5 py-1.5 rounded-lg transition-colors ${
                          hasAny ? 'hover:bg-white/5' : 'opacity-45'
                        }`}
                      >
                        <span
                          className="col-span-3 text-center font-black text-[13px]"
                          style={{ color: cw > 0 ? meta.bg : '#989795' }}
                        >
                          {cw}
                        </span>
                        <span className="col-span-6 flex items-center justify-center gap-2 font-bold text-[#e2e1de]">
                          <span className="w-20 text-right truncate">{meta.label}</span>
                          <ClassificationBadge classification={cid} size="sm" />
                        </span>
                        <span
                          className="col-span-3 text-center font-black text-[13px]"
                          style={{ color: cb > 0 ? meta.bg : '#989795' }}
                        >
                          {cb}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Phase Grades */}
                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                  {(['opening', 'middlegame', 'endgame'] as const).map((ph) => (
                    <div key={ph} className="bg-[#21201d] rounded-lg p-2.5 border border-white/5">
                      <div className="uppercase font-extrabold text-[#989795] text-[10px]">{ph}</div>
                      <div className="font-black text-white mt-1">
                        {review.phases.w[ph].accuracy}% <span className="text-[#989795] font-normal">/</span> {review.phases.b[ph].accuracy}%
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === 'moves' && (
              <div className="text-[13px] rounded-xl overflow-hidden border border-white/5">
                {movePairs.map((pair, idx) => (
                  <div
                    key={pair.n}
                    className={`grid grid-cols-12 items-center px-2 py-1 ${
                      idx % 2 === 1 ? 'bg-[#2b2926]' : 'bg-[#262522]'
                    }`}
                  >
                    <span className="col-span-2 text-xs text-[#989795] font-semibold pl-1">{pair.n}.</span>
                    {[pair.w, pair.b].map((m, mIdx) =>
                      m ? (
                        <button
                          key={mIdx}
                          onClick={() => setCurrentPly(m.ply)}
                          className={`col-span-5 flex items-center justify-between px-2 py-1 rounded font-bold transition-colors ${
                            currentPly === m.ply
                              ? 'bg-[#484642] text-white'
                              : 'hover:bg-white/5 text-[#e2e1de]'
                          }`}
                        >
                          <span>{renderFigurineSan(m.san, m.color)}</span>
                          <ClassificationBadge classification={m.classification} size="xs" />
                        </button>
                      ) : (
                        <span key={mIdx} className="col-span-5" />
                      )
                    )}
                  </div>
                ))}
              </div>
            )}

            {tab === 'retry' && (
              <div className="space-y-3">
                {mistakePlies.length === 0 ? (
                  <div className="text-center text-sm text-[#81b64c] font-bold py-10">
                    Spotless game! Zero mistakes or blunders found.
                  </div>
                ) : (
                  <>
                    <div className="text-xs text-[#989795] flex items-center gap-1.5">
                      <Target className="w-4 h-4 text-[#81b64c]" /> Pick a mistake and play the stronger move on the board!
                    </div>
                    <div className="space-y-1.5">
                      {mistakePlies.map((m) => (
                        <button
                          key={m.ply}
                          onClick={() => {
                            setCurrentPly(m.ply);
                            setRetryState({ status: 'idle', message: '' });
                          }}
                          className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs font-bold ${
                            currentPly === m.ply
                              ? 'bg-[#81b64c]/20 border-[#81b64c]'
                              : 'bg-[#21201d] border-white/5 hover:bg-white/5'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <ClassificationBadge classification={m.classification} size="sm" />
                            <span>
                              {m.moveNumber}.{m.color === 'b' ? '..' : ''} {m.san}
                            </span>
                          </span>
                          <span className="text-[#989795]">Retry →</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Playback Controls */}
          <div className="p-2.5 border-t border-white/10 bg-[#21201d] grid grid-cols-5 gap-1.5">
            <button
              onClick={() => {
                setAutoPlaying(false);
                setCurrentPly(0);
              }}
              className="btn-cb-secondary py-2 flex justify-center"
              title="Start"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setAutoPlaying(false);
                setCurrentPly((p) => Math.max(0, p - 1));
              }}
              className="btn-cb-secondary py-2 flex justify-center"
              title="Previous move"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                if (autoPlaying) {
                  setAutoPlaying(false);
                } else {
                  if (currentPly >= review.moves.length) setCurrentPly(0);
                  setAutoPlaying(true);
                }
              }}
              className="btn-cb-green py-2 flex justify-center"
              title={autoPlaying ? 'Pause auto-play (Space)' : 'Auto-play moves (Space)'}
            >
              {autoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              onClick={() => {
                setAutoPlaying(false);
                setCurrentPly((p) => Math.min(review.moves.length, p + 1));
              }}
              className="btn-cb-secondary py-2 flex justify-center"
              title="Next move"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
              className="btn-cb-secondary py-2 flex justify-center"
              title="Flip board"
            >
              <FlipVertical2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
