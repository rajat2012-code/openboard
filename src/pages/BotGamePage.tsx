import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import {
  Undo2,
  Lightbulb,
  Flag,
  SearchCheck,
  FlipVertical2,
  Volume2,
  VolumeX,
  Download,
  BookOpen,
  RefreshCw,
  Sparkles,
  Share2,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { BOTS, createCustomBot } from '../data/bots';
import { useApp } from '../context/AppContext';
import { ChessBoard } from '../components/board/ChessBoard';
import { PlayerBar } from '../components/board/PlayerBar';
import { EvalBar } from '../components/board/EvalBar';
import { BotAvatar } from '../components/bots/BotAvatar';
import { ClassificationBadge } from '../components/board/ClassificationBadge';
import { enginePool, formatEvalScore } from '../engine/stockfishWorker';
import { classifyMove } from '../engine/classifier';
import { analyzeTactics, generateCoachCommentary } from '../engine/tacticalAnalyzer';
import { lookupOpeningByFen } from '../data/openings';
import { soundEngine } from '../services/sound';
import { renderFigurineSan } from '../utils/figurine';
import { CLASSIFICATION_META } from '../data/themes';
import {
  Arrow,
  BotPlayMode,
  EvalScore,
  MoveClassification,
  PieceColor,
} from '../types';

interface MoveEntry {
  san: string;
  from: string;
  to: string;
  fen: string;
  color: PieceColor;
  classification?: MoveClassification;
}

export const BotGamePage: React.FC = () => {
  const { botId } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const {
    settings,
    updateSettings,
    connectedAccount,
    playerDisplayName,
    savePlayedGame,
    updateProgress,
    notify,
    focusMode,
    toggleFocusMode,
  } = useApp();

  const bot = useMemo(() => {
    if (botId?.startsWith('custom-')) {
      const r = Number(botId.replace('custom-', '')) || 1400;
      return createCustomBot(r);
    }
    return BOTS.find((b) => b.id === botId) || BOTS[0];
  }, [botId]);

  const mode = (search.get('mode') as BotPlayMode) || (bot.tier === 'coach' ? 'coach' : 'assisted');
  const initialUserColor = (search.get('color') as PieceColor) || 'w';

  const [userColor] = useState<PieceColor>(initialUserColor);
  const [orientation, setOrientation] = useState<PieceColor>(initialUserColor);
  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(chessRef.current.fen());
  const [moves, setMoves] = useState<MoveEntry[]>([]);
  const [evalScore, setEvalScore] = useState<EvalScore>({ type: 'cp', value: 25 });
  const [thinking, setThinking] = useState(false);

  // Dual speech bubbles matching reference Play Coach recording!
  const [botBubble, setBotBubble] = useState<string>(bot.quips.start[0]);
  const [feedbackBubble, setFeedbackBubble] = useState<string | null>(
    mode === 'coach' ? "Make your opening move — I'll give you live feedback on every move!" : null
  );
  const [feedbackClass, setFeedbackClass] = useState<MoveClassification | null>(null);

  const [hintArrow, setHintArrow] = useState<Arrow[]>([]);
  const [lastBadge, setLastBadge] = useState<{ square: string; classification: MoveClassification } | null>(null);
  const [gameResult, setGameResult] = useState<{ result: string; reason: string; winner: 'user' | 'bot' | 'draw' } | null>(null);
  const [openingName, setOpeningName] = useState<string>('Starting Position');
  const [premove, setPremove] = useState<{ from: string; to: string; promotion?: string } | null>(null);
  const savedRef = useRef(false);
  const movesEndRef = useRef<HTMLDivElement>(null);

  const showEval = mode === 'coach' || mode === 'assisted';
  const showCoach = mode === 'coach';
  const showBadges = mode === 'coach' || mode === 'assisted';
  const allowTakeback = mode !== 'challenge';
  const allowHint = mode !== 'challenge';

  const pickQuip = useCallback(
    (key: keyof typeof bot.quips) => {
      const arr = bot.quips[key];
      return arr[Math.floor(Math.random() * arr.length)] || '';
    },
    [bot]
  );

  useEffect(() => {
    movesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [moves.length]);

  const finishGame = useCallback(
    async (result: string, reason: string, winner: 'user' | 'bot' | 'draw') => {
      if (savedRef.current) return;
      savedRef.current = true;
      setGameResult({ result, reason, winner });
      soundEngine.play('game-end');
      setBotBubble(
        winner === 'user' ? pickQuip('loss') : winner === 'bot' ? pickQuip('win') : pickQuip('draw')
      );
      setFeedbackBubble(
        winner === 'user'
          ? 'Well played! Click Game Review below to see your accuracy and key moments.'
          : 'Good game! Open Game Review to spot every turning point.'
      );

      const pgn = chessRef.current.pgn();
      const whiteName = userColor === 'w' ? playerDisplayName : bot.name;
      const blackName = userColor === 'b' ? playerDisplayName : bot.name;
      const userRating = connectedAccount?.stats?.chess_rapid?.last?.rating || 1200;

      await savePlayedGame({
        id: `botgame_${Date.now()}`,
        source: 'bot',
        date: Date.now(),
        whiteName,
        blackName,
        whiteRating: userColor === 'w' ? userRating : bot.rating,
        blackRating: userColor === 'b' ? userRating : bot.rating,
        userColor,
        result,
        resultReason: reason,
        timeControl: 'Unlimited',
        pgn,
        openingName: openingName !== 'Starting Position' ? openingName : undefined,
        movesCount: chessRef.current.history().length,
        botId: bot.id,
      });

      updateProgress((prev) => ({
        ...prev,
        gamesPlayed: prev.gamesPlayed + 1,
        wins: prev.wins + (winner === 'user' ? 1 : 0),
        losses: prev.losses + (winner === 'bot' ? 1 : 0),
        draws: prev.draws + (winner === 'draw' ? 1 : 0),
        checkmateWins:
          prev.checkmateWins + (winner === 'user' && reason.toLowerCase().includes('checkmate') ? 1 : 0),
        botsDefeated:
          winner === 'user' && !prev.botsDefeated.includes(bot.id)
            ? [...prev.botsDefeated, bot.id]
            : prev.botsDefeated,
        challengeBotsDefeated:
          winner === 'user' && mode === 'challenge' && !prev.challengeBotsDefeated.includes(bot.id)
            ? [...prev.challengeBotsDefeated, bot.id]
            : prev.challengeBotsDefeated,
      }));
    },
    [bot, connectedAccount, mode, openingName, pickQuip, playerDisplayName, savePlayedGame, updateProgress, userColor]
  );

  const checkEnd = useCallback(() => {
    const c = chessRef.current;
    if (!c.isGameOver()) return false;
    if (c.isCheckmate()) {
      const loser = c.turn();
      const winner = loser === userColor ? 'bot' : 'user';
      finishGame(loser === 'w' ? '0-1' : '1-0', 'Checkmate', winner);
    } else if (c.isStalemate()) {
      finishGame('1/2-1/2', 'Stalemate', 'draw');
    } else if (c.isInsufficientMaterial()) {
      finishGame('1/2-1/2', 'Draw by insufficient material', 'draw');
    } else if (c.isThreefoldRepetition()) {
      finishGame('1/2-1/2', 'Draw by threefold repetition', 'draw');
    } else {
      finishGame('1/2-1/2', 'Draw', 'draw');
    }
    return true;
  }, [finishGame, userColor]);

  const runBotMove = useCallback(async () => {
    const c = chessRef.current;
    if (c.isGameOver() || c.turn() === userColor) return;
    setThinking(true);
    try {
      const currentFen = c.fen();
      const legalMoves = c.moves({ verbose: true });
      if (legalMoves.length === 0) return;

      let chosenUci = '';
      if (Math.random() < bot.randomness && bot.rating < 1100) {
        const pick = legalMoves[Math.floor(Math.random() * legalMoves.length)];
        chosenUci = `${pick.from}${pick.to}${pick.promotion || ''}`;
      } else {
        const res = await enginePool.bot.analyze({
          fen: currentFen,
          depth: bot.depth,
          moveTimeMs: bot.moveTimeMs,
          multipv: bot.randomness > 0.15 ? 3 : 1,
          skillLevel: bot.skillLevel,
        });
        if (bot.randomness > 0.1 && res.lines.length > 1 && Math.random() < bot.randomness) {
          const idx = Math.floor(Math.random() * Math.min(res.lines.length, 3));
          chosenUci = res.lines[idx].pv[0] || res.bestMove;
        } else {
          chosenUci = res.bestMove;
        }
      }

      if (!chosenUci || chosenUci.length < 4) {
        const fallback = legalMoves[0];
        chosenUci = `${fallback.from}${fallback.to}${fallback.promotion || ''}`;
      }

      const mv = c.move({
        from: chosenUci.slice(0, 2) as any,
        to: chosenUci.slice(2, 4) as any,
        promotion: (chosenUci[4] || 'q') as any,
      });

      if (mv) {
        const afterFen = c.fen();
        setFen(afterFen);
        const opening = lookupOpeningByFen(afterFen);
        if (opening) setOpeningName(opening.name);

        if (c.inCheck()) {
          soundEngine.play('check');
          setBotBubble(pickQuip('check'));
        } else if (mv.captured) {
          soundEngine.play('capture');
          setBotBubble(pickQuip('capture'));
        } else if (mv.flags.includes('k') || mv.flags.includes('q')) {
          soundEngine.play('castle');
          setBotBubble("Okay, king's tucked in safely! Time for some action.");
        } else {
          soundEngine.play('move');
        }

        setMoves((prev) => [
          ...prev,
          { san: mv.san, from: mv.from, to: mv.to, fen: afterFen, color: mv.color },
        ]);
        setHintArrow([]);

        if (!checkEnd() && showEval) {
          enginePool.analysis.analyze({ fen: afterFen, depth: 8, multipv: 1 }).then((r) => {
            if (r.lines[0]?.score) setEvalScore(r.lines[0].score);
          });
        }
      }
    } catch (err) {
      console.warn('Bot move error:', err);
    } finally {
      setThinking(false);
    }
  }, [bot, checkEnd, pickQuip, showEval, userColor]);

  // Execute premove cleanly
  useEffect(() => {
    if (!thinking && premove && chessRef.current.turn() === userColor && !gameResult) {
      const pm = premove;
      setPremove(null);
      try {
        const legal = chessRef.current.moves({ verbose: true });
        if (legal.some((m) => m.from === pm.from && m.to === pm.to)) {
          handleUserMove(pm);
        }
      } catch {}
    }
  }, [thinking, premove, fen, gameResult, userColor]);

  // Stop pending engine searches on unmount
  useEffect(() => {
    return () => {
      enginePool.bot.stop();
      enginePool.analysis.stop();
    };
  }, []);

  useEffect(() => {
    soundEngine.play('game-start');
    if (userColor === 'b' && moves.length === 0 && !gameResult) {
      const t = setTimeout(runBotMove, 500);
      return () => clearTimeout(t);
    }
  }, [userColor]);

  const handleUserMove = useCallback(
    (move: { from: string; to: string; promotion?: string }) => {
      const c = chessRef.current;
      if (c.isGameOver() || c.turn() !== userColor || thinking) return false;
      const fenBefore = c.fen();

      let mv;
      try {
        mv = c.move({ from: move.from as any, to: move.to as any, promotion: (move.promotion || 'q') as any });
      } catch {
        soundEngine.play('illegal');
        return false;
      }
      if (!mv) {
        soundEngine.play('illegal');
        return false;
      }

      const fenAfter = c.fen();
      const uci = `${mv.from}${mv.to}${mv.promotion || ''}`;
      setFen(fenAfter);
      setHintArrow([]);

      const opening = lookupOpeningByFen(fenAfter);
      if (opening) setOpeningName(opening.name);

      if (c.inCheck()) soundEngine.play('check');
      else if (mv.promotion) soundEngine.play('promote');
      else if (mv.flags.includes('k') || mv.flags.includes('q')) soundEngine.play('castle');
      else if (mv.captured) soundEngine.play('capture');
      else soundEngine.play('move');

      const entry: MoveEntry = { san: mv.san, from: mv.from, to: mv.to, fen: fenAfter, color: mv.color };
      setMoves((prev) => [...prev, entry]);

      if (showBadges || showCoach) {
        const prevEvalSnapshot = evalScore;
        Promise.all([
          enginePool.analysis.analyze({ fen: fenBefore, depth: 8, multipv: 2 }),
          enginePool.analysis.analyze({ fen: fenAfter, depth: 8, multipv: 1 }),
        ]).then(([bRes, aRes]) => {
          const bestUci = bRes.bestMove || uci;
          const evBefore = bRes.lines[0]?.score || prevEvalSnapshot;
          const evAfter = aRes.lines[0]?.score || evBefore;
          setEvalScore(evAfter);

          const cls = classifyMove({
            playedUci: uci,
            bestUci,
            secondBestScore: bRes.lines[1]?.score || null,
            evalBefore: evBefore,
            evalAfter: evAfter,
            color: mv.color,
            fenBefore,
            fenAfter,
            isBook: Boolean(opening && moves.length < 14),
            isCapture: Boolean(mv.captured),
          });

          setLastBadge({ square: mv.to, classification: cls.classification });
          setFeedbackClass(cls.classification);

          if (cls.classification === 'brilliant') setBotBubble(pickQuip('brilliant'));
          else if (cls.classification === 'blunder') setBotBubble(pickQuip('blunder'));

          if (showCoach) {
            const bestSan = (() => {
              try {
                const t = new Chess(fenBefore);
                const bm = t.move({ from: bestUci.slice(0, 2) as any, to: bestUci.slice(2, 4) as any, promotion: 'q' });
                return bm?.san || mv.san;
              } catch {
                return mv.san;
              }
            })();
            const tactics = analyzeTactics(
              fenBefore,
              fenAfter,
              mv.san,
              uci,
              mv.color,
              Math.floor(moves.length / 2) + 1
            );
            const msg = generateCoachCommentary({
              san: mv.san,
              classification: cls.classification,
              bestMoveSan: bestSan,
              openingName: opening?.name || openingName,
              tactics,
              evalAfterText: formatEvalScore(evAfter),
            });
            setFeedbackBubble(msg);
          }
        });
      }

      if (!checkEnd()) {
        setTimeout(runBotMove, 220);
      }
      return true;
    },
    [checkEnd, evalScore, moves.length, openingName, pickQuip, runBotMove, showBadges, showCoach, thinking, userColor]
  );

  const handleHint = async () => {
    if (!allowHint || thinking || gameResult) return;
    const res = await enginePool.analysis.analyze({ fen, depth: 11, multipv: 1 });
    if (res.bestMove && res.bestMove.length >= 4) {
      setHintArrow([
        { from: res.bestMove.slice(0, 2), to: res.bestMove.slice(2, 4), color: '#81b64c' },
      ]);
      const c = new Chess(fen);
      try {
        const mv = c.move({ from: res.bestMove.slice(0, 2) as any, to: res.bestMove.slice(2, 4) as any, promotion: 'q' });
        if (mv) {
          setFeedbackClass('best');
          setFeedbackBubble(`Hint: ${mv.san} (${res.bestMove.slice(0, 2)} → ${res.bestMove.slice(2, 4)}) looks strongest here!`);
        }
      } catch {}
    }
  };

  const handleTakeback = () => {
    if (!allowTakeback || moves.length === 0 || thinking) return;
    chessRef.current.undo();
    if (chessRef.current.turn() !== userColor && chessRef.current.history().length > 0) {
      chessRef.current.undo();
      setMoves((prev) => prev.slice(0, -2));
    } else {
      setMoves((prev) => prev.slice(0, -1));
    }
    setFen(chessRef.current.fen());
    setLastBadge(null);
    setFeedbackClass(null);
    setHintArrow([]);
    setGameResult(null);
    savedRef.current = false;
  };

  const handleResign = () => {
    if (gameResult) return;
    if (settings.confirmResign && !window.confirm(`Resign against ${bot.name}?`)) return;
    finishGame(userColor === 'w' ? '0-1' : '1-0', 'You resigned', 'bot');
  };

  const handleNewGame = () => {
    chessRef.current = new Chess();
    setFen(chessRef.current.fen());
    setMoves([]);
    setEvalScore({ type: 'cp', value: 25 });
    setLastBadge(null);
    setFeedbackClass(null);
    setHintArrow([]);
    setGameResult(null);
    setOpeningName('Starting Position');
    setPremove(null);
    setBotBubble(bot.quips.start[0]);
    setFeedbackBubble(mode === 'coach' ? "New game! Show me what you've got." : null);
    savedRef.current = false;
    soundEngine.play('game-start');
    if (userColor === 'b') setTimeout(runBotMove, 400);
  };

  const openGameReview = () => {
    const pgn = chessRef.current.pgn();
    const userRating = connectedAccount?.stats?.chess_rapid?.last?.rating || 1200;
    navigate('/review', {
      state: {
        pgn,
        whiteName: userColor === 'w' ? playerDisplayName : bot.name,
        blackName: userColor === 'b' ? playerDisplayName : bot.name,
        whiteRating: userColor === 'w' ? userRating : bot.rating,
        blackRating: userColor === 'b' ? userRating : bot.rating,
        result: gameResult?.result || '*',
      },
    });
  };

  const downloadPgn = () => {
    const pgn = chessRef.current.pgn();
    if (!pgn) return;
    const blob = new Blob([pgn], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `openboard-${bot.id}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
    notify('PGN downloaded!', 'success');
  };

  const lastMv = moves[moves.length - 1] || null;
  const movePairs = [];
  for (let i = 0; i < moves.length; i += 2) {
    movePairs.push({ num: Math.floor(i / 2) + 1, w: moves[i], b: moves[i + 1] });
  }

  return (
    <div
      className={
        focusMode
          ? 'h-screen w-full flex items-center justify-center gap-4 px-4 py-2 overflow-hidden bg-[#1e1d1a]'
          : 'h-[calc(100vh-0px)] max-h-screen flex items-center justify-center p-2 sm:p-4 overflow-y-auto lg:overflow-hidden'
      }
    >
      <div
        className={
          focusMode
            ? 'flex items-center justify-center gap-4 w-full h-full'
            : 'w-full max-w-[1160px] grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch'
        }
      >
        {/* === CENTER BOARD STAGE === */}
        <div
          className={
            focusMode
              ? 'flex flex-col justify-center gap-1 shrink-0'
              : 'lg:col-span-7 xl:col-span-8 flex flex-col justify-center gap-1 max-w-[660px] mx-auto w-full'
          }
          style={
            focusMode
              ? { width: 'min(calc(100vh - 116px), calc(100vw - 390px))' }
              : undefined
          }
        >
          <PlayerBar
            name={bot.name}
            rating={bot.rating}
            title={bot.title}
            avatar={<BotAvatar bot={bot} size="sm" />}
            color={userColor === 'w' ? 'b' : 'w'}
            fen={fen}
            pieceSet={settings.pieceSet}
            isTurn={chessRef.current.turn() !== userColor && !gameResult}
            subtitle={thinking ? 'Thinking…' : bot.style}
          />

          <div className="flex items-stretch gap-2">
            {showEval && <EvalBar score={evalScore} orientation={orientation} />}
            <div className="flex-1 min-w-0">
              <ChessBoard
                fen={fen}
                orientation={orientation}
                settings={settings}
                interactive={!gameResult}
                allowedColor={userColor}
                lastMove={lastMv ? { from: lastMv.from, to: lastMv.to } : null}
                moveBadge={showBadges ? lastBadge : null}
                arrows={hintArrow}
                premove={premove}
                onMove={handleUserMove}
                onPremove={setPremove}
              />
            </div>
          </div>

          <PlayerBar
            name={playerDisplayName}
            rating={connectedAccount?.stats?.chess_rapid?.last?.rating || 1200}
            color={userColor}
            fen={fen}
            pieceSet={settings.pieceSet}
            isTurn={chessRef.current.turn() === userColor && !gameResult}
          />
        </div>

        {/* === RIGHT "PLAY COACH" PANEL (EXACT DUAL-BUBBLE UX) === */}
        <div
          className={
            focusMode
              ? 'w-[330px] shrink-0 bg-[#262522] border border-white/10 rounded-xl shadow-2xl flex flex-col overflow-hidden h-[calc(100vh-24px)]'
              : 'lg:col-span-5 xl:col-span-4 bg-[#262522] border border-white/10 rounded-xl shadow-2xl flex flex-col overflow-hidden h-[560px] lg:h-[675px]'
          }
        >
          {/* Clean Centered Header */}
          <div className="relative h-12 px-4 flex items-center justify-center bg-[#21201d] border-b border-white/10 shrink-0">
            <button
              onClick={toggleFocusMode}
              className="absolute left-3 p-1.5 rounded-lg hover:bg-white/10 text-[#989795] hover:text-white transition-colors"
              title={focusMode ? 'Exit Focus Mode' : 'Enter Focus Mode'}
            >
              {focusMode ? <Minimize2 className="w-4 h-4 text-[#81b64c]" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <h2 className="font-extrabold text-[15px] text-white tracking-tight">
              {bot.tier === 'coach' || mode === 'coach' ? 'Play Coach' : `Play ${bot.name}`}
            </h2>
            <button
              onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
              className="absolute right-3 p-1.5 rounded-lg hover:bg-white/10 text-[#989795] hover:text-white transition-colors"
              title={settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
            >
              {settings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>

          {/* Dual White Coach Speech Bubbles */}
          <div className="p-3.5 flex items-start gap-3 bg-[#262522] border-b border-white/5 shrink-0">
            <BotAvatar bot={bot} size="lg" className="rounded-lg shadow-lg" />
            <div className="flex-1 min-w-0 space-y-2">
              {/* Top Bubble: Bot / Coach Reaction */}
              <div key={botBubble} className="relative bg-white text-[#262421] rounded-lg px-3 py-2 shadow-md animate-bubble-in">
                <div className="absolute -left-1.5 top-3 w-3 h-3 bg-white rotate-45" />
                <p className="relative text-[12.5px] font-semibold leading-snug">{botBubble}</p>
              </div>

              {/* Bottom Bubble: Live Move Feedback */}
              {feedbackBubble && (
                <div key={feedbackBubble} className="bg-white text-[#262421] rounded-lg px-3 py-2 shadow-md animate-bubble-in">
                  <div className="flex items-start gap-2">
                    {feedbackClass && showBadges && (
                      <ClassificationBadge classification={feedbackClass} size="sm" className="mt-0.5" />
                    )}
                    <p className="text-[12.5px] font-semibold leading-snug text-[#2b2926]">
                      {feedbackClass && showBadges && (
                        <span
                          className="font-black mr-1"
                          style={{
                            color:
                              feedbackClass === 'inaccuracy'
                                ? '#a67b00'
                                : CLASSIFICATION_META[feedbackClass].bg,
                          }}
                        >
                          {CLASSIFICATION_META[feedbackClass].label}!
                        </span>
                      )}
                      {feedbackBubble}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Game Over Quick Action Banner */}
          {gameResult && (
            <div className="px-3.5 py-3 bg-[#81b64c]/15 border-b border-[#81b64c]/30 space-y-2 shrink-0">
              <div className="flex items-center justify-between text-sm font-black text-white">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  {gameResult.winner === 'user'
                    ? 'You Won!'
                    : gameResult.winner === 'bot'
                    ? `${bot.name} Won`
                    : 'Draw!'}
                </span>
                <span className="text-xs font-bold text-[#c3c2be]">
                  {gameResult.result} • {gameResult.reason}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={openGameReview} className="btn-cb-green py-2 text-xs flex items-center justify-center gap-1.5">
                  <SearchCheck className="w-4 h-4" /> Game Review
                </button>
                <button onClick={handleNewGame} className="btn-cb-secondary py-2 text-xs flex items-center justify-center gap-1.5">
                  <RefreshCw className="w-4 h-4" /> New Game
                </button>
              </div>
            </div>
          )}

          {/* Opening Name Header Strip */}
          <div className="px-3.5 py-2 flex items-center justify-between bg-[#21201d]/70 border-b border-white/5 text-xs shrink-0">
            <span className="font-semibold text-[#c3c2be] truncate flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#a88865] shrink-0" />
              {openingName}
            </span>
            <button
              onClick={openGameReview}
              className="text-[11px] font-bold text-[#81b64c] hover:underline shrink-0"
              title="Open full Game Review"
            >
              Review →
            </button>
          </div>

          {/* Alternating-Row Figurine Move List */}
          <div className="flex-1 overflow-y-auto text-[13px]">
            {movePairs.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#989795] text-center px-6">
                Play your first move on the board! Live Coach feedback, eval bar, and hints are all free.
              </div>
            ) : (
              <div>
                {movePairs.map((pair, idx) => (
                  <div
                    key={pair.num}
                    className={`grid grid-cols-12 items-center px-3 py-1.5 ${
                      idx % 2 === 1 ? 'bg-[#2b2926]' : 'bg-[#262522]'
                    }`}
                  >
                    <span className="col-span-2 text-xs font-semibold text-[#989795]">
                      {pair.num}.
                    </span>
                    <span className="col-span-5 font-bold text-[#f1f0ec]">
                      <span
                        className={`inline-flex px-1.5 py-0.5 rounded ${
                          idx === movePairs.length - 1 && !pair.b ? 'bg-[#484642]' : ''
                        }`}
                      >
                        {renderFigurineSan(pair.w?.san, 'w')}
                      </span>
                    </span>
                    <span className="col-span-5 font-bold text-[#e2e1de]">
                      {pair.b ? (
                        <span
                          className={`inline-flex px-1.5 py-0.5 rounded ${
                            idx === movePairs.length - 1 ? 'bg-[#484642]' : ''
                          }`}
                        >
                          {renderFigurineSan(pair.b?.san, 'b')}
                        </span>
                      ) : (
                        ''
                      )}
                    </span>
                  </div>
                ))}
                <div ref={movesEndRef} />
              </div>
            )}
          </div>

          {/* Iconic 3-Button Action Bar (Resign | GREEN HINT | Undo) */}
          <div className="p-3 bg-[#21201d] border-t border-white/10 space-y-2.5 shrink-0">
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={handleResign}
                disabled={Boolean(gameResult)}
                className="btn-cb-secondary py-3 flex items-center justify-center hover:text-red-400 disabled:opacity-40"
                title="Resign"
              >
                <Flag className="w-5 h-5" />
              </button>
              <button
                onClick={handleHint}
                disabled={!allowHint || thinking || Boolean(gameResult)}
                className="btn-cb-green py-3 flex items-center justify-center disabled:opacity-40"
                title="Coach Hint"
              >
                <Lightbulb className="w-5 h-5 fill-white" />
              </button>
              <button
                onClick={handleTakeback}
                disabled={!allowTakeback || moves.length === 0 || thinking}
                className="btn-cb-secondary py-3 flex items-center justify-center disabled:opacity-40"
                title="Takeback / Undo"
              >
                <Undo2 className="w-5 h-5" />
              </button>
            </div>

            {/* Utility Icon Strip */}
            <div className="flex items-center justify-between px-1 text-[#989795]">
              <div className="flex items-center gap-3">
                <button
                  onClick={openGameReview}
                  disabled={moves.length < 2}
                  className="hover:text-white disabled:opacity-40 flex items-center gap-1 text-[11px] font-bold"
                  title="Review Game Free"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  onClick={downloadPgn}
                  disabled={moves.length === 0}
                  className="hover:text-white disabled:opacity-40"
                  title="Download PGN"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                  className="hover:text-white"
                  title="Flip Board"
                >
                  <FlipVertical2 className="w-4 h-4" />
                </button>
              </div>
              <button
                onClick={() => navigate('/bots')}
                className="text-[11px] font-bold hover:text-white"
              >
                Switch Bot
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
