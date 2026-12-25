import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import {
  GraduationCap,
  Flag,
  BookOpen,
  Eye,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
  ChevronRight,
  Timer,
} from 'lucide-react';
import { LESSONS } from '../data/lessons';
import { ENDGAME_DRILLS } from '../data/endgames';
import { getOpenings } from '../data/openings';
import { useApp } from '../context/AppContext';
import { ChessBoard } from '../components/board/ChessBoard';
import { enginePool } from '../engine/stockfishWorker';
import { soundEngine } from '../services/sound';
import { EndgameDrill, LessonItem } from '../types';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];
const randSq = () => `${FILES[Math.floor(Math.random() * 8)]}${RANKS[Math.floor(Math.random() * 8)]}`;

export const LearnPage: React.FC = () => {
  const [search] = useSearchParams();
  const { settings, progress, updateProgress, notify } = useApp();
  const [tab, setTab] = useState<'lessons' | 'endgames' | 'openings' | 'vision'>(
    (search.get('tab') as any) || 'lessons'
  );

  // Lessons state
  const [activeLesson, setActiveLesson] = useState<LessonItem>(LESSONS[0]);
  const [stepIdx, setStepIdx] = useState(0);
  const [lessonFen, setLessonFen] = useState(LESSONS[0].steps[0].fen);
  const [lessonMsg, setLessonMsg] = useState(LESSONS[0].steps[0].instruction);
  const [showLessonHint, setShowLessonHint] = useState(false);

  // Endgame drill state
  const [activeDrill, setActiveDrill] = useState<EndgameDrill>(ENDGAME_DRILLS[0]);
  const drillChessRef = useRef(new Chess(ENDGAME_DRILLS[0].fen));
  const [drillFen, setDrillFen] = useState(ENDGAME_DRILLS[0].fen);
  const [drillStatus, setDrillStatus] = useState('');

  // Openings explorer
  const openings = useMemo(() => getOpenings(), []);
  const [opFilter, setOpFilter] = useState<'All' | 'e4' | 'd4' | 'Flank'>('All');
  const [selectedOpening, setSelectedOpening] = useState(openings[0]);

  // Vision Trainer
  const [visionActive, setVisionActive] = useState(false);
  const [visionTarget, setVisionTarget] = useState('e4');
  const [visionScore, setVisionScore] = useState(0);
  const visionScoreRef = useRef(0);
  visionScoreRef.current = visionScore;
  const [visionTime, setVisionTime] = useState(30);
  const [visionFlash, setVisionFlash] = useState<'good' | 'bad' | null>(null);

  useEffect(() => {
    setStepIdx(0);
    setLessonFen(activeLesson.steps[0].fen);
    setLessonMsg(activeLesson.steps[0].instruction);
    setShowLessonHint(false);
  }, [activeLesson]);

  useEffect(() => {
    drillChessRef.current = new Chess(activeDrill.fen);
    setDrillFen(activeDrill.fen);
    setDrillStatus(activeDrill.description);
  }, [activeDrill]);

  useEffect(() => {
    if (!visionActive) return;
    const t = setInterval(() => {
      setVisionTime((p) => {
        if (p <= 1) {
          setVisionActive(false);
          const finalScore = visionScoreRef.current;
          updateProgress((prev) => ({
            ...prev,
            visionBest: Math.max(prev.visionBest, finalScore),
          }));
          notify(`Vision session finished! Score: ${finalScore}`, 'success');
          return 30;
        }
        return p - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [visionActive]);

  const currentStep = activeLesson.steps[stepIdx] || activeLesson.steps[0];

  const handleLessonMove = (m: { from: string; to: string; promotion?: string }) => {
    const uci = `${m.from}${m.to}${m.promotion || ''}`;
    const expected = currentStep.expectedMoves || [];
    const ok =
      expected.length === 0 ||
      expected.some((ex) => ex.toLowerCase() === uci.toLowerCase() || (ex.length === 5 && uci.startsWith(ex.slice(0, 4))));

    if (!ok) {
      soundEngine.play('puzzle-bad');
      setLessonMsg(`Try again! ${currentStep.hint}`);
      return false;
    }

    const c = new Chess(lessonFen);
    try {
      c.move({ from: m.from as any, to: m.to as any, promotion: (m.promotion || 'q') as any });
    } catch {
      return false;
    }
    setLessonFen(c.fen());
    soundEngine.play('puzzle-good');
    setLessonMsg(currentStep.successText);

    if (stepIdx + 1 < activeLesson.steps.length) {
      setTimeout(() => {
        setStepIdx(stepIdx + 1);
        setLessonFen(activeLesson.steps[stepIdx + 1].fen);
        setLessonMsg(activeLesson.steps[stepIdx + 1].instruction);
        setShowLessonHint(false);
      }, 950);
    } else {
      updateProgress((p) => ({
        ...p,
        lessonsCompleted: p.lessonsCompleted.includes(activeLesson.id)
          ? p.lessonsCompleted
          : [...p.lessonsCompleted, activeLesson.id],
      }));
    }
    return true;
  };

  const handleDrillMove = (m: { from: string; to: string; promotion?: string }) => {
    const c = drillChessRef.current;
    if (c.isGameOver()) return false;
    try {
      const mv = c.move({ from: m.from as any, to: m.to as any, promotion: (m.promotion || 'q') as any });
      if (!mv) return false;
    } catch {
      return false;
    }
    setDrillFen(c.fen());
    soundEngine.play(c.inCheck() ? 'check' : 'move');

    if (c.isCheckmate()) {
      soundEngine.play('puzzle-good');
      setDrillStatus('Checkmate!! Endgame drill completed!');
      updateProgress((p) => ({
        ...p,
        endgamesCompleted: p.endgamesCompleted.includes(activeDrill.id)
          ? p.endgamesCompleted
          : [...p.endgamesCompleted, activeDrill.id],
      }));
      return true;
    }
    if (c.isDraw()) {
      setDrillStatus(
        activeDrill.goal === 'draw'
          ? 'Held the draw!! Drill completed!'
          : 'Game ended in a draw. Try again to win!'
      );
      if (activeDrill.goal === 'draw') {
        updateProgress((p) => ({
          ...p,
          endgamesCompleted: p.endgamesCompleted.includes(activeDrill.id)
            ? p.endgamesCompleted
            : [...p.endgamesCompleted, activeDrill.id],
        }));
      }
      return true;
    }

    // Engine responds
    enginePool.bot.analyze({ fen: c.fen(), depth: 9, moveTimeMs: 400 }).then((res) => {
      if (res.bestMove && res.bestMove.length >= 4 && !c.isGameOver()) {
        try {
          c.move({
            from: res.bestMove.slice(0, 2) as any,
            to: res.bestMove.slice(2, 4) as any,
            promotion: (res.bestMove[4] || 'q') as any,
          });
          setDrillFen(c.fen());
          soundEngine.play('move');
        } catch {}
      }
    });
    return true;
  };

  const handleVisionClick = (sq: string) => {
    if (!visionActive) return;
    if (sq === visionTarget) {
      soundEngine.play('move');
      setVisionScore((s) => s + 1);
      setVisionFlash('good');
      setVisionTarget(randSq());
    } else {
      soundEngine.play('illegal');
      setVisionFlash('bad');
    }
    setTimeout(() => setVisionFlash(null), 180);
  };

  const filteredOpenings = openings.filter((o) => opFilter === 'All' || o.category === opFilter);

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black flex items-center gap-3">
          <GraduationCap className="w-8 h-8 text-[#81b64c]" /> Learn Chess
        </h1>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'lessons', label: 'Lessons', icon: GraduationCap },
            { id: 'endgames', label: 'Endgame Drills', icon: Flag },
            { id: 'openings', label: 'Openings', icon: BookOpen },
            { id: 'vision', label: 'Vision Trainer', icon: Eye },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 transition-colors ${
                tab === id
                  ? 'bg-[#81b64c] border-[#81b64c] text-white'
                  : 'bg-[var(--bg-surface)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      {/* LESSONS */}
      {tab === 'lessons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {LESSONS.map((l) => {
              const done = progress.lessonsCompleted.includes(l.id);
              return (
                <button
                  key={l.id}
                  onClick={() => setActiveLesson(l)}
                  className={`w-full p-3.5 rounded-xl border text-left transition-colors ${
                    activeLesson.id === l.id
                      ? 'bg-[#81b64c]/20 border-[#81b64c]'
                      : 'bg-[var(--bg-surface)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-sm">{l.title}</span>
                    {done && <CheckCircle2 className="w-4 h-4 text-[#81b64c] shrink-0" />}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {l.category} • {l.level} • {l.duration}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="lg:col-span-8 space-y-4">
            <div className="max-w-[540px] mx-auto">
              <ChessBoard
                fen={lessonFen}
                orientation={lessonFen.split(' ')[1] === 'b' ? 'b' : 'w'}
                settings={settings}
                interactive
                allowedColor={lessonFen.split(' ')[1] === 'b' ? 'b' : 'w'}
                arrows={showLessonHint && currentStep.arrows ? currentStep.arrows.map((a) => ({ from: a.from, to: a.to, color: a.color || '#81b64c' })) : []}
                highlights={currentStep.highlights?.map((s) => ({ square: s, color: '#81b64c' })) || []}
                onMove={handleLessonMove}
              />
            </div>
            <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold uppercase text-[#81b64c]">
                  {activeLesson.title} • Step {stepIdx + 1}/{activeLesson.steps.length}
                </div>
                <p className="text-sm font-bold mt-1">{lessonMsg}</p>
              </div>
              <button onClick={() => setShowLessonHint(true)} className="btn-cb-secondary px-4 py-2 text-xs flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4 text-amber-400" /> Hint
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ENDGAME DRILLS */}
      {tab === 'endgames' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {ENDGAME_DRILLS.map((d) => (
              <button
                key={d.id}
                onClick={() => setActiveDrill(d)}
                className={`w-full p-3.5 rounded-xl border text-left transition-colors ${
                  activeDrill.id === d.id
                    ? 'bg-[#81b64c]/20 border-[#81b64c]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-sm">{d.title}</span>
                  {progress.endgamesCompleted.includes(d.id) && (
                    <CheckCircle2 className="w-4 h-4 text-[#81b64c] shrink-0" />
                  )}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {d.category} • {d.difficulty} • Goal: {d.goal.toUpperCase()}
                </div>
              </button>
            ))}
          </div>
          <div className="lg:col-span-8 space-y-4">
            <div className="max-w-[540px] mx-auto">
              <ChessBoard
                fen={drillFen}
                orientation={activeDrill.fen.split(' ')[1] === 'b' ? 'b' : 'w'}
                settings={settings}
                interactive
                allowedColor={activeDrill.fen.split(' ')[1] === 'b' ? 'b' : 'w'}
                onMove={handleDrillMove}
              />
            </div>
            <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-xs font-extrabold uppercase text-[#81b64c]">
                  {activeDrill.title} ({activeDrill.goal})
                </div>
                <p className="text-sm font-bold mt-1">{drillStatus}</p>
                <p className="text-xs text-[var(--text-muted)] mt-1">Tip: {activeDrill.tip}</p>
              </div>
              <button
                onClick={() => {
                  drillChessRef.current = new Chess(activeDrill.fen);
                  setDrillFen(activeDrill.fen);
                  setDrillStatus(activeDrill.description);
                }}
                className="btn-cb-secondary px-4 py-2 text-xs flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" /> Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OPENINGS */}
      {tab === 'openings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex gap-1.5">
              {(['All', 'e4', 'd4', 'Flank'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setOpFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    opFilter === f ? 'bg-[#81b64c] border-[#81b64c] text-white' : 'bg-[var(--bg-surface)] border-[var(--border-color)]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
              {filteredOpenings.map((op) => (
                <button
                  key={`${op.eco}-${op.name}`}
                  onClick={() => setSelectedOpening(op)}
                  className={`w-full p-3 rounded-xl border text-left transition-colors ${
                    selectedOpening.name === op.name
                      ? 'bg-[#81b64c]/20 border-[#81b64c]'
                      : 'bg-[var(--bg-surface)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs">{op.name}</span>
                    <span className="text-[10px] font-mono text-[#81b64c] font-bold">{op.eco}</span>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5 truncate">
                    {op.moves.join(' ')}
                  </div>
                </button>
              ))}
            </div>
          </div>
          <div className="lg:col-span-7 space-y-4">
            <div className="max-w-[500px] mx-auto">
              <ChessBoard fen={selectedOpening.fen} settings={settings} interactive={false} />
            </div>
            <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-black text-xl">{selectedOpening.name}</h2>
                <span className="px-2.5 py-1 rounded bg-[var(--bg-panel)] font-mono text-xs font-bold text-[#81b64c]">
                  {selectedOpening.eco}
                </span>
              </div>
              <div className="font-mono text-xs text-[var(--text-secondary)]">
                {selectedOpening.moves.join(' ')}
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{selectedOpening.idea}</p>
              {/* W/D/B Bar */}
              <div className="space-y-1">
                <div className="h-3 rounded-full overflow-hidden flex text-[10px] font-bold">
                  <div style={{ width: `${selectedOpening.winRate.w}%` }} className="bg-[#f2f1ed]" />
                  <div style={{ width: `${selectedOpening.winRate.d}%` }} className="bg-[#888580]" />
                  <div style={{ width: `${selectedOpening.winRate.b}%` }} className="bg-[#2c2a27]" />
                </div>
                <div className="flex justify-between text-[11px] font-bold text-[var(--text-muted)]">
                  <span>White {selectedOpening.winRate.w}%</span>
                  <span>Draw {selectedOpening.winRate.d}%</span>
                  <span>Black {selectedOpening.winRate.b}%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VISION TRAINER */}
      {tab === 'vision' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 max-w-[560px] mx-auto w-full relative">
            <ChessBoard
              fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
              settings={{ ...settings, coordinates: 'none' }}
              interactive={false}
              showCoordinates={false}
              onSquareClick={handleVisionClick}
            />
            {visionActive && (
              <div className="pointer-events-none fixed sm:absolute inset-0 flex items-center justify-center z-40">
                <div
                  className={`text-6xl sm:text-7xl font-black drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)] transition-transform ${
                    visionFlash === 'good'
                      ? 'text-[#81b64c] scale-110'
                      : visionFlash === 'bad'
                      ? 'text-red-500 scale-95'
                      : 'text-white/90'
                  }`}
                >
                  {visionTarget}
                </div>
              </div>
            )}
          </div>
          <div className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-6 shadow-xl space-y-5 text-center">
            <Eye className="w-10 h-10 text-[#81b64c] mx-auto" />
            <h2 className="text-2xl font-black">Coordinate Vision Trainer</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Click the square shown on the board as fast as possible in 30 seconds! Coordinates are hidden
              to build true board intuition.
            </p>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-[var(--bg-card)] rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Score</div>
                <div className="text-2xl font-black text-[#81b64c]">{visionScore}</div>
              </div>
              <div className="bg-[var(--bg-card)] rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Time</div>
                <div className="text-2xl font-black font-mono flex items-center justify-center gap-1">
                  <Timer className="w-4 h-4" /> {visionTime}s
                </div>
              </div>
              <div className="bg-[var(--bg-card)] rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Best</div>
                <div className="text-2xl font-black text-amber-400">{progress.visionBest}</div>
              </div>
            </div>
            <button
              onClick={() => {
                setVisionScore(0);
                setVisionTime(30);
                setVisionTarget(randSq());
                setVisionActive(true);
              }}
              className="w-full btn-cb-green py-3.5 text-base flex items-center justify-center gap-2"
            >
              {visionActive ? 'Restart Session' : 'Start 30s Vision Drill'} <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
