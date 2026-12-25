import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import { QRCodeSVG } from 'qrcode.react';
import {
  Copy,
  Check,
  Send,
  Flag,
  Handshake,
  RotateCcw,
  RefreshCw,
  FlipVertical2,
  Eye,
  SearchCheck,
  Share2,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getRoomTokenKey, getSocket } from '../services/socket';
import { getBestRating } from '../services/chesscomApi';
import { ChessBoard } from '../components/board/ChessBoard';
import { PlayerBar } from '../components/board/PlayerBar';
import { EvalBar } from '../components/board/EvalBar';
import { soundEngine } from '../services/sound';
import { enginePool } from '../engine/stockfishWorker';
import { renderFigurineSan } from '../utils/figurine';
import { EvalScore, PieceColor } from '../types';

export const FriendRoomPage: React.FC = () => {
  const { roomId = '' } = useParams();
  const navigate = useNavigate();
  const { settings, connectedAccount, playerDisplayName, savePlayedGame, updateProgress, notify } = useApp();

  const [room, setRoom] = useState<any>(null);
  const [role, setRole] = useState<'w' | 'b' | 'spectator'>('spectator');
  const [token, setToken] = useState<string>(() => localStorage.getItem(getRoomTokenKey(roomId)) || '');
  const [error, setError] = useState<string | null>(null);
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [liveClocks, setLiveClocks] = useState<{ w: number; b: number }>({ w: 0, b: 0 });
  const [chatInput, setChatInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [premove, setPremove] = useState<{ from: string; to: string; promotion?: string } | null>(null);
  const [showSpecEval, setShowSpecEval] = useState(false);
  const [evalScore, setEvalScore] = useState<EvalScore>({ type: 'cp', value: 0 });

  // Optimistic local state eliminates ANY snap-back or network lag on move!
  const [optimistic, setOptimistic] = useState<{
    fen: string;
    from: string;
    to: string;
    san: string;
    color: PieceColor;
    moveCount: number;
  } | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const movesEndRef = useRef<HTMLDivElement>(null);
  const savedFinishedRef = useRef(false);
  const roleRef = useRef(role);
  roleRef.current = role;

  const shareUrl = `${window.location.origin}/play/friend/${roomId.toUpperCase()}`;

  useEffect(() => {
    const socket = getSocket();
    const storedToken = localStorage.getItem(getRoomTokenKey(roomId)) || '';

    const join = () => {
      socket.emit(
        'room:join',
        {
          roomId: roomId.toUpperCase(),
          token: storedToken || undefined,
          name: playerDisplayName || 'Challenger',
          rating: connectedAccount ? getBestRating(connectedAccount.stats) : 1200,
          avatar: connectedAccount?.profile?.avatar,
        },
        (res: any) => {
          if (!res?.ok) {
            setError(res?.error || 'Could not join challenge room.');
            return;
          }
          if (res.token) {
            localStorage.setItem(getRoomTokenKey(roomId), res.token);
            setToken(res.token);
          }
          setRole(res.role);
          setOrientation(res.role === 'b' ? 'b' : 'w');
          setRoom(res.state);
          setLiveClocks(res.state.clocks);
          setOptimistic(null);
          setError(null);
        }
      );
    };

    const onState = (next: any) => {
      setRoom(next);
      setLiveClocks(next.clocks);
      // Clear optimistic state as soon as the server catches up or game ends
      setOptimistic((prev) => {
        if (!prev) return null;
        if (next.status === 'finished' || next.moves.length >= prev.moveCount) return null;
        return prev;
      });
      if (next.status === 'finished') setPremove(null);
    };

    const onRole = (nextRole: 'w' | 'b' | 'spectator') => {
      setRole(nextRole);
      setOrientation(nextRole === 'b' ? 'b' : 'w');
      setPremove(null);
      setOptimistic(null);
      soundEngine.play('game-start');
      notify(`Rematch started! You are now playing as ${nextRole === 'w' ? 'White' : 'Black'}.`, 'info');
    };

    // Only play remote SFX for the opponent's/spectator's moves (your own move plays instantly!)
    const onMoveSfx = (info: any) => {
      setOptimistic((prev) => {
        if (prev && prev.san === info.san) return prev;
        if (info.check) soundEngine.play('check');
        else if (info.promotion) soundEngine.play('promote');
        else if (info.castle) soundEngine.play('castle');
        else if (info.captured) soundEngine.play('capture');
        else soundEngine.play('move');
        return prev;
      });
    };

    socket.on('room:state', onState);
    socket.on('room:role', onRole);
    socket.on('room:move-sfx', onMoveSfx);
    if (socket.connected) join();
    else socket.once('connect', join);

    return () => {
      socket.off('room:state', onState);
      socket.off('room:role', onRole);
      socket.off('room:move-sfx', onMoveSfx);
    };
  }, [roomId]);

  // Smart clock ticking: 1000ms normally (10x fewer re-renders -> silky smooth!), 100ms only in time scramble (<20s)
  useEffect(() => {
    if (!room || room.status !== 'active' || room.settings.baseMs === 0 || room.moves.length === 0) return;
    const activeTurn: PieceColor = optimistic ? (optimistic.color === 'w' ? 'b' : 'w') : room.turn;
    const activeRemaining = liveClocks[activeTurn] ?? 0;
    const step = activeRemaining < 20000 ? 100 : 1000;
    const t = setInterval(() => {
      setLiveClocks((prev) => ({
        ...prev,
        [activeTurn]: Math.max(0, prev[activeTurn] - step),
      }));
    }, step);
    return () => clearInterval(t);
  }, [room?.status, room?.turn, room?.moves?.length, room?.settings?.baseMs, optimistic?.color, liveClocks.w < 20000, liveClocks.b < 20000]);

  // Auto-save finished friend game
  useEffect(() => {
    if (room?.status === 'finished' && !savedFinishedRef.current) {
      savedFinishedRef.current = true;
      soundEngine.play('game-end');
      savePlayedGame({
        id: `friend_${room.id}_${Date.now()}`,
        source: 'friend',
        date: Date.now(),
        whiteName: room.white?.name || 'White',
        blackName: room.black?.name || 'Black',
        whiteRating: room.white?.rating,
        blackRating: room.black?.rating,
        userColor: role === 'spectator' ? undefined : role,
        result: room.result || '*',
        resultReason: room.resultReason || undefined,
        timeControl: room.settings.timeControlLabel,
        pgn: room.pgn,
        movesCount: room.moves.length,
      });
      if (role !== 'spectator') {
        const won = (role === 'w' && room.result === '1-0') || (role === 'b' && room.result === '0-1');
        const draw = room.result === '1/2-1/2';
        updateProgress((p) => ({
          ...p,
          gamesPlayed: p.gamesPlayed + 1,
          friendGamesPlayed: p.friendGamesPlayed + 1,
          wins: p.wins + (won ? 1 : 0),
          draws: p.draws + (draw ? 1 : 0),
          losses: p.losses + (!won && !draw ? 1 : 0),
        }));
      }
    } else if (room?.status === 'active') {
      savedFinishedRef.current = false;
    }
  }, [room?.status]);

  const displayFen = optimistic?.fen || room?.fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const displayTurn: PieceColor = optimistic
    ? optimistic.color === 'w'
      ? 'b'
      : 'w'
    : room?.turn || 'w';

  const handleMove = useCallback(
    (move: { from: string; to: string; promotion?: string }) => {
      if (roleRef.current === 'spectator' || !room || room.status !== 'active') return false;
      if (displayTurn !== roleRef.current) return false;

      // Validate and apply IMMEDIATELY (optimistic) so the piece NEVER snaps back or lags!
      let mv: any = null;
      let nextFen = '';
      try {
        const localChess = new Chess(displayFen);
        mv = localChess.move({
          from: move.from as any,
          to: move.to as any,
          promotion: (move.promotion || 'q') as any,
        });
        if (!mv) {
          soundEngine.play('illegal');
          return false;
        }
        nextFen = localChess.fen();
        if (localChess.inCheck()) soundEngine.play('check');
        else if (mv.promotion) soundEngine.play('promote');
        else if (mv.flags.includes('k') || mv.flags.includes('q')) soundEngine.play('castle');
        else if (mv.captured) soundEngine.play('capture');
        else soundEngine.play('move');
      } catch {
        soundEngine.play('illegal');
        return false;
      }

      const expectedCount = (room.moves?.length || 0) + 1;
      setOptimistic({
        fen: nextFen,
        from: mv.from,
        to: mv.to,
        san: mv.san,
        color: mv.color,
        moveCount: expectedCount,
      });

      getSocket().emit('room:move', { roomId: room.id, token, ...move }, (res: any) => {
        if (!res?.ok) {
          // Server rejected -> roll back cleanly
          setOptimistic(null);
          soundEngine.play('illegal');
        }
      });
      return true;
    },
    [displayFen, displayTurn, room, token]
  );

  // Execute premove cleanly when turn arrives
  useEffect(() => {
    if (room?.status === 'active' && role !== 'spectator' && displayTurn === role && premove) {
      const pm = premove;
      setPremove(null);
      handleMove(pm);
    }
  }, [room?.status, role, displayTurn, premove, handleMove]);

  // Spectator eval bar update
  useEffect(() => {
    if (role === 'spectator' && showSpecEval && displayFen) {
      enginePool.analysis.analyze({ fen: displayFen, depth: 9, multipv: 1 }).then((res) => {
        if (res.lines[0]?.score) setEvalScore(res.lines[0].score);
      });
    }
  }, [role, showSpecEval, displayFen]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room?.chat?.length]);

  const combinedMoves = useMemo(() => {
    const base = room?.moves || [];
    if (optimistic && base.length < optimistic.moveCount) {
      return [...base, { san: optimistic.san, from: optimistic.from, to: optimistic.to, color: optimistic.color }];
    }
    return base;
  }, [room?.moves, optimistic]);

  useEffect(() => {
    movesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [combinedMoves.length]);

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    getSocket().emit('room:chat', {
      roomId: room.id,
      token,
      text: chatInput,
      name: playerDisplayName || 'Guest',
    });
    setChatInput('');
  };

  const copyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    notify('Challenge link copied!', 'success');
    setTimeout(() => setCopied(false), 1800);
  };

  if (error) {
    return (
      <div className="max-w-lg mx-auto p-8 mt-12 bg-[var(--bg-surface)] border border-red-500/30 rounded-2xl text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-red-400 mx-auto" />
        <h2 className="font-black text-xl">{error}</h2>
        <button onClick={() => navigate('/play')} className="btn-cb-green px-6 py-2.5 text-sm">
          Create New Challenge
        </button>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="h-[60vh] flex items-center justify-center text-[var(--text-muted)] font-bold">
        Connecting to challenge room {roomId.toUpperCase()}…
      </div>
    );
  }

  const topColor: PieceColor = orientation === 'w' ? 'b' : 'w';
  const bottomColor: PieceColor = orientation;
  const topPlayer = topColor === 'w' ? room.white : room.black;
  const bottomPlayer = bottomColor === 'w' ? room.white : room.black;
  const lastMv = combinedMoves[combinedMoves.length - 1] || null;
  const movePairs = [];
  for (let i = 0; i < combinedMoves.length; i += 2) {
    movePairs.push({ num: Math.floor(i / 2) + 1, w: combinedMoves[i], b: combinedMoves[i + 1] });
  }

  const openReview = () => {
    navigate('/review', {
      state: {
        pgn: room.pgn,
        whiteName: room.white?.name || 'White',
        blackName: room.black?.name || 'Black',
        whiteRating: room.white?.rating,
        blackRating: room.black?.rating,
        result: room.result || '*',
      },
    });
  };

  return (
    <div className="max-w-7xl mx-auto p-3 sm:p-5 lg:p-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Board Column */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-1 max-w-[680px] mx-auto w-full">
          <PlayerBar
            name={topPlayer?.name || 'Waiting for opponent…'}
            rating={topPlayer?.rating}
            color={topColor}
            fen={displayFen}
            pieceSet={settings.pieceSet}
            timeMs={room.settings.baseMs > 0 ? liveClocks[topColor] : null}
            isTurn={room.status === 'active' && displayTurn === topColor}
            connected={topPlayer?.connected}
            lowTimeWarning={settings.lowTimeWarning}
          />

          <div className="flex items-stretch gap-2">
            {role === 'spectator' && showSpecEval && (
              <EvalBar score={evalScore} orientation={orientation} />
            )}
            <div className="flex-1 min-w-0">
              <ChessBoard
                fen={displayFen}
                orientation={orientation}
                settings={settings}
                interactive={room.status === 'active' && role !== 'spectator'}
                allowedColor={role === 'spectator' ? 'none' : role}
                lastMove={lastMv ? { from: lastMv.from, to: lastMv.to } : null}
                premove={premove}
                onMove={handleMove}
                onPremove={setPremove}
              />
            </div>
          </div>

          <PlayerBar
            name={bottomPlayer?.name || 'Waiting for opponent…'}
            rating={bottomPlayer?.rating}
            color={bottomColor}
            fen={displayFen}
            pieceSet={settings.pieceSet}
            timeMs={room.settings.baseMs > 0 ? liveClocks[bottomColor] : null}
            isTurn={room.status === 'active' && displayTurn === bottomColor}
            connected={bottomPlayer?.connected}
            lowTimeWarning={settings.lowTimeWarning}
          />
        </div>

        {/* Right Panel */}
        <div className="lg:col-span-5 xl:col-span-4 bg-[#262522] border border-white/10 rounded-xl shadow-2xl overflow-hidden flex flex-col h-[580px] lg:h-[680px]">
          <div className="px-4 py-3 bg-[#21201d] border-b border-white/10 flex items-center justify-between">
            <div>
              <div className="text-xs font-extrabold uppercase text-[#81b64c] tracking-wider flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5" /> Room {room.id} • {room.settings.timeControlLabel}
              </div>
              <div className="text-[11px] text-[#989795]">
                You are:{' '}
                <strong className="text-white">
                  {role === 'w' ? 'White' : role === 'b' ? 'Black' : 'Spectator'}
                </strong>
                {room.spectatorCount > 0 ? ` • ${room.spectatorCount} watching` : ''}
              </div>
            </div>
            {role === 'spectator' && (
              <button
                onClick={() => setShowSpecEval((v) => !v)}
                className={`px-2 py-1 rounded text-[11px] font-bold flex items-center gap-1 ${
                  showSpecEval ? 'bg-[#81b64c] text-white' : 'bg-[#2c2a27] text-[#989795]'
                }`}
              >
                <Eye className="w-3 h-3" /> Eval
              </button>
            )}
          </div>

          {room.status === 'waiting' && (
            <div className="p-4 border-b border-white/10 bg-[#81b64c]/10 space-y-3 text-center">
              <div className="font-extrabold text-sm">Share this link with a friend to start!</div>
              <div className="flex justify-center">
                <div className="bg-white p-2.5 rounded-xl shadow">
                  <QRCodeSVG value={shareUrl} size={112} />
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={shareUrl}
                  className="flex-1 text-xs font-mono px-2.5 py-2 rounded-lg bg-[#21201d] border border-white/10 truncate"
                />
                <button onClick={copyLink} className="btn-cb-green px-3 py-2 text-xs flex items-center gap-1">
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}

          {room.status === 'finished' && (
            <div className="p-4 bg-[#81b64c]/15 border-b border-[#81b64c]/30 space-y-2.5">
              <div className="font-black text-base">
                {room.result} — {room.resultReason}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={openReview} className="btn-cb-green py-2 text-xs flex items-center justify-center gap-1">
                  <SearchCheck className="w-4 h-4" /> Review Free
                </button>
                {role !== 'spectator' ? (
                  <button
                    onClick={() => getSocket().emit('room:rematch', { roomId: room.id, token })}
                    className="btn-cb-secondary py-2 text-xs flex items-center justify-center gap-1"
                  >
                    <RefreshCw className="w-4 h-4" />
                    {room.rematchOffer && room.rematchOffer !== role ? 'Accept Rematch' : 'Rematch'}
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(room.pgn || '');
                      notify('Game PGN copied!', 'success');
                    }}
                    className="btn-cb-secondary py-2 text-xs flex items-center justify-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy PGN
                  </button>
                )}
              </div>
              {room.pgn && role !== 'spectator' && (
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(room.pgn);
                    notify('Game PGN copied — share it so anyone can review!', 'success');
                  }}
                  className="w-full py-1.5 rounded-lg text-[11px] font-bold bg-[#2c2a27] hover:bg-[#3c3a37] border border-white/10 flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-3 h-3" /> Copy PGN for Sharing Review
                </button>
              )}
            </div>
          )}

          {role !== 'spectator' && room.drawOffer && room.drawOffer !== role && room.status === 'active' && (
            <div className="px-4 py-2.5 bg-amber-500/20 border-b border-amber-500/30 flex items-center justify-between text-xs font-bold">
              <span>Opponent offered a draw</span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => getSocket().emit('room:draw-offer', { roomId: room.id, token })}
                  className="px-2.5 py-1 rounded bg-[#81b64c] text-white"
                >
                  Accept
                </button>
                <button
                  onClick={() => getSocket().emit('room:draw-decline', { roomId: room.id, token })}
                  className="px-2.5 py-1 rounded bg-[#2c2a27]"
                >
                  Decline
                </button>
              </div>
            </div>
          )}
          {role !== 'spectator' && room.takebackOffer && room.takebackOffer !== role && room.status === 'active' && (
            <div className="px-4 py-2.5 bg-sky-500/20 border-b border-sky-500/30 flex items-center justify-between text-xs font-bold">
              <span>Takeback requested</span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => getSocket().emit('room:takeback-request', { roomId: room.id, token })}
                  className="px-2.5 py-1 rounded bg-[#81b64c] text-white"
                >
                  Accept
                </button>
                <button
                  onClick={() => getSocket().emit('room:takeback-decline', { roomId: room.id, token })}
                  className="px-2.5 py-1 rounded bg-[#2c2a27]"
                >
                  Decline
                </button>
              </div>
            </div>
          )}

          {/* Alternating Figurine Move list */}
          <div className="h-44 overflow-y-auto border-b border-white/10 text-[13px]">
            {movePairs.length === 0 ? (
              <div className="text-[#989795] text-xs text-center py-10">No moves yet.</div>
            ) : (
              movePairs.map((pair, idx) => (
                <div
                  key={pair.num}
                  className={`grid grid-cols-12 items-center px-3 py-1 ${
                    idx % 2 === 1 ? 'bg-[#2b2926]' : 'bg-[#262522]'
                  }`}
                >
                  <span className="col-span-2 text-xs text-[#989795] font-semibold">{pair.num}.</span>
                  <span className="col-span-5 font-bold text-[#f1f0ec]">
                    {renderFigurineSan(pair.w?.san, 'w')}
                  </span>
                  <span className="col-span-5 font-bold text-[#e2e1de]">
                    {pair.b ? renderFigurineSan(pair.b?.san, 'b') : ''}
                  </span>
                </div>
              ))
            )}
            <div ref={movesEndRef} />
          </div>

          {/* Live Chat */}
          <div className="flex-1 overflow-y-auto p-3 space-y-1.5 text-xs">
            {room.chat?.map((msg: any) => (
              <div
                key={msg.id}
                className={msg.role === 'system' ? 'text-[#989795] italic text-center py-0.5' : ''}
              >
                {msg.role !== 'system' && (
                  <strong className="text-[#81b64c] mr-1.5">{msg.sender}:</strong>
                )}
                <span>{msg.text}</span>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {room.settings.allowChat && (
            <form onSubmit={sendChat} className="px-3 py-2 border-t border-white/10 flex gap-2">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Say hi or send GG…"
                className="flex-1 px-3 py-2 rounded-lg text-xs bg-[#21201d] border border-white/10 focus:outline-none focus:ring-1 focus:ring-[#81b64c]"
              />
              <button type="submit" className="btn-cb-secondary px-3 py-2">
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          )}

          {/* Controls */}
          <div className="p-2.5 border-t border-white/10 bg-[#21201d] grid grid-cols-4 gap-1.5">
            <button
              disabled={role === 'spectator' || room.status !== 'active' || !room.settings.allowTakebacks}
              onClick={() => getSocket().emit('room:takeback-request', { roomId: room.id, token })}
              className="btn-cb-secondary py-2 text-[11px] flex flex-col items-center gap-0.5 disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Undo
            </button>
            <button
              disabled={role === 'spectator' || room.status !== 'active'}
              onClick={() => getSocket().emit('room:draw-offer', { roomId: room.id, token })}
              className="btn-cb-secondary py-2 text-[11px] flex flex-col items-center gap-0.5 disabled:opacity-40"
            >
              <Handshake className="w-3.5 h-3.5" /> Draw
            </button>
            <button
              onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
              className="btn-cb-secondary py-2 text-[11px] flex flex-col items-center gap-0.5"
            >
              <FlipVertical2 className="w-3.5 h-3.5" /> Flip
            </button>
            <button
              disabled={role === 'spectator' || room.status !== 'active'}
              onClick={() => {
                if (!settings.confirmResign || window.confirm('Resign this game?')) {
                  getSocket().emit('room:resign', { roomId: room.id, token });
                }
              }}
              className="btn-cb-secondary py-2 text-[11px] flex flex-col items-center gap-0.5 hover:text-red-400 disabled:opacity-40"
            >
              <Flag className="w-3.5 h-3.5" /> Resign
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
