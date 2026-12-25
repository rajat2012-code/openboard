import { Server, Socket } from 'socket.io';
import { Chess } from 'chess.js';
import crypto from 'crypto';

export type RoomColor = 'w' | 'b';
export type RoomStatus = 'waiting' | 'active' | 'finished';

export interface PlayerSeat {
  token: string;
  socketId: string | null;
  name: string;
  rating: number;
  avatar?: string;
  connected: boolean;
}

export interface ChatMessage {
  id: string;
  sender: string;
  role: 'w' | 'b' | 'spectator' | 'system';
  text: string;
  timestamp: number;
}

export interface MoveRecord {
  san: string;
  from: string;
  to: string;
  promotion?: string;
  fen: string;
  color: RoomColor;
  timestamp: number;
  timeLeftMs: number;
}

export interface RoomSettings {
  baseMs: number; // 0 = unlimited
  incrementMs: number;
  timeControlLabel: string;
  hostColor: 'w' | 'b' | 'random';
  allowTakebacks: boolean;
  allowSpectators: boolean;
  allowChat: boolean;
}

export interface GameRoom {
  id: string;
  createdAt: number;
  settings: RoomSettings;
  status: RoomStatus;
  fen: string;
  pgn: string;
  turn: RoomColor;
  moves: MoveRecord[];
  white: PlayerSeat | null;
  black: PlayerSeat | null;
  spectators: Map<string, { socketId: string; name: string }>;
  clocks: { w: number; b: number };
  lastMoveAt: number | null;
  result: string | null; // '1-0' | '0-1' | '1/2-1/2' | null
  resultReason: string | null;
  drawOffer: RoomColor | null;
  takebackOffer: RoomColor | null;
  rematchOffer: RoomColor | null;
  chat: ChatMessage[];
  hostToken: string;
  chess: Chess;
}

const rooms = new Map<string, GameRoom>();

function generateRoomId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = '';
  for (let i = 0; i < 6; i++) {
    id += chars[crypto.randomInt(chars.length)];
  }
  return rooms.has(id) ? generateRoomId() : id;
}

function generateToken(): string {
  return crypto.randomBytes(12).toString('hex');
}

function serializeRoom(room: GameRoom, viewerRole?: 'w' | 'b' | 'spectator') {
  const now = Date.now();
  let liveW = room.clocks.w;
  let liveB = room.clocks.b;
  if (room.status === 'active' && room.settings.baseMs > 0 && room.lastMoveAt && room.moves.length >= 1) {
    const elapsed = Math.max(0, now - room.lastMoveAt);
    if (room.turn === 'w') liveW = Math.max(0, liveW - elapsed);
    else liveB = Math.max(0, liveB - elapsed);
  }
  return {
    id: room.id,
    createdAt: room.createdAt,
    settings: room.settings,
    status: room.status,
    fen: room.fen,
    pgn: room.pgn,
    turn: room.turn,
    moves: room.moves,
    white: room.white
      ? {
          name: room.white.name,
          rating: room.white.rating,
          avatar: room.white.avatar,
          connected: room.white.connected,
        }
      : null,
    black: room.black
      ? {
          name: room.black.name,
          rating: room.black.rating,
          avatar: room.black.avatar,
          connected: room.black.connected,
        }
      : null,
    spectatorCount: room.spectators.size,
    clocks: { w: liveW, b: liveB },
    serverTime: now,
    result: room.result,
    resultReason: room.resultReason,
    drawOffer: room.drawOffer,
    takebackOffer: room.takebackOffer,
    rematchOffer: room.rematchOffer,
    chat: room.chat.slice(-80),
    viewerRole,
  };
}

function pushSystemMsg(room: GameRoom, text: string) {
  room.chat.push({
    id: generateToken().slice(0, 8),
    sender: 'OpenBoard',
    role: 'system',
    text,
    timestamp: Date.now(),
  });
}

function finishRoom(io: Server, room: GameRoom, result: string, reason: string) {
  if (room.status === 'finished') return;
  room.status = 'finished';
  room.result = result;
  room.resultReason = reason;
  room.drawOffer = null;
  room.takebackOffer = null;
  room.chess.header(
    'Event',
    `OpenBoard Friend Match (${room.settings.timeControlLabel})`,
    'Site',
    'OpenBoard',
    'Date',
    new Date(room.createdAt).toISOString().slice(0, 10).replace(/-/g, '.'),
    'White',
    room.white?.name || 'White',
    'Black',
    room.black?.name || 'Black',
    'Result',
    result,
    'TimeControl',
    room.settings.baseMs === 0 ? '-' : `${Math.round(room.settings.baseMs / 1000)}+${Math.round(room.settings.incrementMs / 1000)}`
  );
  room.pgn = room.chess.pgn();
  pushSystemMsg(room, `Game over: ${result} — ${reason}`);
  io.to(room.id).emit('room:state', serializeRoom(room));
}

function checkGameOver(io: Server, room: GameRoom) {
  const c = room.chess;
  if (c.isCheckmate()) {
    const winner = c.turn() === 'w' ? '0-1' : '1-0';
    finishRoom(io, room, winner, 'Checkmate');
  } else if (c.isStalemate()) {
    finishRoom(io, room, '1/2-1/2', 'Stalemate');
  } else if (c.isThreefoldRepetition()) {
    finishRoom(io, room, '1/2-1/2', 'Draw by threefold repetition');
  } else if (c.isInsufficientMaterial()) {
    finishRoom(io, room, '1/2-1/2', 'Draw by insufficient material');
  } else if (c.isDraw()) {
    finishRoom(io, room, '1/2-1/2', 'Draw by 50-move rule');
  }
}

export function getRoomSummary(id: string) {
  const room = rooms.get(id.toUpperCase());
  if (!room) return null;
  return serializeRoom(room);
}

export function listActiveRooms() {
  return Array.from(rooms.values())
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 20)
    .map((r) => ({
      id: r.id,
      status: r.status,
      timeControlLabel: r.settings.timeControlLabel,
      white: r.white?.name || null,
      black: r.black?.name || null,
      spectatorCount: r.spectators.size,
      moveCount: r.moves.length,
    }));
}

export function createChallengeRoom(params: {
  settings: Partial<RoomSettings>;
  hostName: string;
  hostRating?: number;
  hostAvatar?: string;
}) {
  const id = generateRoomId();
  const token = generateToken();
  const baseMs =
    typeof params.settings.baseMs === 'number' && Number.isFinite(params.settings.baseMs)
      ? Math.max(0, Math.min(3 * 60 * 60 * 1000, Math.round(params.settings.baseMs)))
      : 5 * 60 * 1000;
  const incrementMs =
    typeof params.settings.incrementMs === 'number' && Number.isFinite(params.settings.incrementMs)
      ? Math.max(0, Math.min(180 * 1000, Math.round(params.settings.incrementMs)))
      : 3000;
  const hostColorSetting = params.settings.hostColor || 'random';
  const assignedColor: RoomColor =
    hostColorSetting === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : hostColorSetting;

  const settings: RoomSettings = {
    baseMs,
    incrementMs,
    timeControlLabel: params.settings.timeControlLabel || (baseMs === 0 ? 'Unlimited' : `${Math.round(baseMs / 60000)}+${Math.round(incrementMs / 1000)}`),
    hostColor: hostColorSetting,
    allowTakebacks: params.settings.allowTakebacks !== false,
    allowSpectators: params.settings.allowSpectators !== false,
    allowChat: params.settings.allowChat !== false,
  };

  const seat: PlayerSeat = {
    token,
    socketId: null,
    name: (params.hostName || 'Player 1').slice(0, 28),
    rating: Number(params.hostRating) || 1200,
    avatar: params.hostAvatar,
    connected: false,
  };

  const chess = new Chess();
  const room: GameRoom = {
    id,
    createdAt: Date.now(),
    settings,
    status: 'waiting',
    fen: chess.fen(),
    pgn: '',
    turn: 'w',
    moves: [],
    white: assignedColor === 'w' ? seat : null,
    black: assignedColor === 'b' ? seat : null,
    spectators: new Map(),
    clocks: { w: baseMs, b: baseMs },
    lastMoveAt: null,
    result: null,
    resultReason: null,
    drawOffer: null,
    takebackOffer: null,
    rematchOffer: null,
    chat: [],
    hostToken: token,
    chess,
  };

  pushSystemMsg(room, `${seat.name} created a ${settings.timeControlLabel} challenge. Share the link to play!`);
  rooms.set(id, room);

  return { roomId: id, token, color: assignedColor, room: serializeRoom(room, assignedColor) };
}

export function attachRoomSocketServer(io: Server) {
  // Periodic timeout check every 500ms + stale room cleanup
  setInterval(() => {
    const now = Date.now();
    for (const [id, room] of rooms.entries()) {
      // Remove rooms older than 6 hours if inactive
      if (now - room.createdAt > 6 * 60 * 60 * 1000 && room.status !== 'active') {
        rooms.delete(id);
        continue;
      }
      if (room.status === 'active' && room.settings.baseMs > 0 && room.lastMoveAt && room.moves.length >= 1) {
        const elapsed = now - room.lastMoveAt;
        const activeClock = room.clocks[room.turn] - elapsed;
        if (activeClock <= 0) {
          room.clocks[room.turn] = 0;
          const winner = room.turn === 'w' ? '0-1' : '1-0';
          finishRoom(io, room, winner, 'Timeout');
        }
      }
    }
  }, 500);

  io.on('connection', (socket: Socket) => {
    let joinedRoomId: string | null = null;
    let role: 'w' | 'b' | 'spectator' = 'spectator';

    socket.on(
      'room:join',
      (
        payload: { roomId: string; token?: string; name?: string; rating?: number; avatar?: string },
        cb?: (res: any) => void
      ) => {
        const roomId = String(payload?.roomId || '').toUpperCase().trim();
        const room = rooms.get(roomId);
        if (!room) {
          cb?.({ ok: false, error: 'Room not found or expired.' });
          return;
        }

        joinedRoomId = roomId;
        socket.join(roomId);

        const incomingToken = payload.token;
        let assignedToken = incomingToken || '';
        const playerName = (payload.name || 'Challenger').slice(0, 28);
        const playerRating = Number(payload.rating) || 1200;

        // Reconnect existing seat
        if (incomingToken && room.white?.token === incomingToken) {
          room.white.socketId = socket.id;
          room.white.connected = true;
          role = 'w';
        } else if (incomingToken && room.black?.token === incomingToken) {
          room.black.socketId = socket.id;
          room.black.connected = true;
          role = 'b';
        } else if (!room.white && room.status === 'waiting') {
          assignedToken = generateToken();
          room.white = {
            token: assignedToken,
            socketId: socket.id,
            name: playerName,
            rating: playerRating,
            avatar: payload.avatar,
            connected: true,
          };
          role = 'w';
          pushSystemMsg(room, `${playerName} joined as White!`);
        } else if (!room.black && room.status === 'waiting') {
          assignedToken = generateToken();
          room.black = {
            token: assignedToken,
            socketId: socket.id,
            name: playerName,
            rating: playerRating,
            avatar: payload.avatar,
            connected: true,
          };
          role = 'b';
          pushSystemMsg(room, `${playerName} joined as Black!`);
        } else {
          if (!room.settings.allowSpectators) {
            cb?.({ ok: false, error: 'Spectators are disabled for this room.' });
            return;
          }
          role = 'spectator';
          room.spectators.set(socket.id, { socketId: socket.id, name: playerName });
        }

        // Start game if both seats filled and still waiting
        if (room.status === 'waiting' && room.white && room.black) {
          room.status = 'active';
          room.lastMoveAt = Date.now();
          pushSystemMsg(room, `Game started! White to move.`);
        }

        io.to(roomId).emit('room:state', serializeRoom(room));
        cb?.({
          ok: true,
          role,
          token: assignedToken || undefined,
          state: serializeRoom(room, role),
        });
      }
    );

    socket.on(
      'room:move',
      (
        payload: { roomId: string; token?: string; from: string; to: string; promotion?: string },
        cb?: (res: any) => void
      ) => {
        const room = rooms.get(String(payload?.roomId || joinedRoomId || '').toUpperCase());
        if (!room || room.status !== 'active') {
          cb?.({ ok: false, error: 'Game is not active.' });
          return;
        }
        const playerColor: RoomColor | null =
          room.white?.token === payload.token
            ? 'w'
            : room.black?.token === payload.token
            ? 'b'
            : null;
        if (!playerColor || playerColor !== room.turn) {
          cb?.({ ok: false, error: 'Not your turn.' });
          return;
        }

        const now = Date.now();
        // Apply clock decrement after the first move has been played
        if (room.settings.baseMs > 0 && room.lastMoveAt && room.moves.length >= 1) {
          const elapsed = Math.max(0, now - room.lastMoveAt);
          room.clocks[playerColor] = Math.max(0, room.clocks[playerColor] - elapsed);
          if (room.clocks[playerColor] <= 0) {
            const winner = playerColor === 'w' ? '0-1' : '1-0';
            finishRoom(io, room, winner, 'Timeout');
            cb?.({ ok: false, error: 'Time expired.' });
            return;
          }
        }

        try {
          const mv = room.chess.move({
            from: payload.from,
            to: payload.to,
            promotion: (payload.promotion || 'q') as any,
          });
          if (!mv) {
            cb?.({ ok: false, error: 'Illegal move.' });
            return;
          }

          if (room.settings.baseMs > 0) {
            room.clocks[playerColor] += room.settings.incrementMs;
          }
          room.lastMoveAt = now;
          room.fen = room.chess.fen();
          room.pgn = room.chess.pgn();
          room.turn = room.chess.turn() as RoomColor;
          room.drawOffer = null;
          room.takebackOffer = null;

          room.moves.push({
            san: mv.san,
            from: mv.from,
            to: mv.to,
            promotion: mv.promotion,
            fen: room.fen,
            color: playerColor,
            timestamp: now,
            timeLeftMs: room.clocks[playerColor],
          });

          checkGameOver(io, room);
          io.to(room.id).emit('room:state', serializeRoom(room));
          io.to(room.id).emit('room:move-sfx', {
            captured: Boolean(mv.captured),
            san: mv.san,
            check: room.chess.inCheck(),
            castle: mv.flags.includes('k') || mv.flags.includes('q'),
            promotion: Boolean(mv.promotion),
          });
          cb?.({ ok: true, move: mv });
        } catch {
          cb?.({ ok: false, error: 'Invalid move.' });
        }
      }
    );

    socket.on('room:chat', (payload: { roomId: string; token?: string; text: string; name?: string }) => {
      const room = rooms.get(String(payload?.roomId || joinedRoomId || '').toUpperCase());
      if (!room || !room.settings.allowChat) return;
      const text = String(payload.text || '').trim().slice(0, 300);
      if (!text) return;
      const senderRole: 'w' | 'b' | 'spectator' =
        room.white?.token === payload.token
          ? 'w'
          : room.black?.token === payload.token
          ? 'b'
          : 'spectator';
      const senderName =
        senderRole === 'w'
          ? room.white?.name || 'White'
          : senderRole === 'b'
          ? room.black?.name || 'Black'
          : payload.name || 'Spectator';
      room.chat.push({
        id: generateToken().slice(0, 8),
        sender: senderName,
        role: senderRole,
        text,
        timestamp: Date.now(),
      });
      io.to(room.id).emit('room:state', serializeRoom(room));
    });

    socket.on('room:resign', (payload: { roomId: string; token?: string }) => {
      const room = rooms.get(String(payload?.roomId || joinedRoomId || '').toUpperCase());
      if (!room || room.status !== 'active') return;
      const c: RoomColor | null =
        room.white?.token === payload.token ? 'w' : room.black?.token === payload.token ? 'b' : null;
      if (!c) return;
      finishRoom(io, room, c === 'w' ? '0-1' : '1-0', `${c === 'w' ? 'White' : 'Black'} resigned`);
    });

    socket.on('room:draw-offer', (payload: { roomId: string; token?: string }) => {
      const room = rooms.get(String(payload?.roomId || joinedRoomId || '').toUpperCase());
      if (!room || room.status !== 'active') return;
      const c: RoomColor | null =
        room.white?.token === payload.token ? 'w' : room.black?.token === payload.token ? 'b' : null;
      if (!c) return;
      if (room.drawOffer && room.drawOffer !== c) {
        finishRoom(io, room, '1/2-1/2', 'Draw by agreement');
        return;
      }
      room.drawOffer = c;
      pushSystemMsg(room, `${c === 'w' ? room.white?.name : room.black?.name} offered a draw.`);
      io.to(room.id).emit('room:state', serializeRoom(room));
    });

    socket.on('room:draw-decline', (payload: { roomId: string; token?: string }) => {
      const room = rooms.get(String(payload?.roomId || joinedRoomId || '').toUpperCase());
      if (!room || room.status !== 'active') return;
      const c: RoomColor | null =
        room.white?.token === payload.token ? 'w' : room.black?.token === payload.token ? 'b' : null;
      if (!c || !room.drawOffer || room.drawOffer === c) return;
      room.drawOffer = null;
      pushSystemMsg(room, `${c === 'w' ? room.white?.name : room.black?.name} declined the draw offer.`);
      io.to(room.id).emit('room:state', serializeRoom(room));
    });

    socket.on('room:takeback-request', (payload: { roomId: string; token?: string }) => {
      const room = rooms.get(String(payload?.roomId || joinedRoomId || '').toUpperCase());
      if (!room || room.status !== 'active' || !room.settings.allowTakebacks || room.moves.length === 0) return;
      const c: RoomColor | null =
        room.white?.token === payload.token ? 'w' : room.black?.token === payload.token ? 'b' : null;
      if (!c) return;
      if (room.takebackOffer && room.takebackOffer !== c) {
        // Accepted! Undo last move and restore clock if possible
        const undone = room.chess.undo();
        if (undone) {
          room.moves.pop();
          const prevMove = room.moves[room.moves.length - 1];
          if (prevMove && room.settings.baseMs > 0 && prevMove.color === undone.color) {
            room.clocks[undone.color] = prevMove.timeLeftMs;
          }
          room.fen = room.chess.fen();
          room.pgn = room.chess.pgn();
          room.turn = room.chess.turn() as RoomColor;
          room.lastMoveAt = Date.now();
          pushSystemMsg(room, `Takeback accepted.`);
        }
        room.takebackOffer = null;
      } else {
        room.takebackOffer = c;
        pushSystemMsg(room, `${c === 'w' ? room.white?.name : room.black?.name} requested a takeback.`);
      }
      io.to(room.id).emit('room:state', serializeRoom(room));
    });

    socket.on('room:takeback-decline', (payload: { roomId: string; token?: string }) => {
      const room = rooms.get(String(payload?.roomId || joinedRoomId || '').toUpperCase());
      if (!room || room.status !== 'active') return;
      const c: RoomColor | null =
        room.white?.token === payload.token ? 'w' : room.black?.token === payload.token ? 'b' : null;
      if (!c || !room.takebackOffer || room.takebackOffer === c) return;
      room.takebackOffer = null;
      pushSystemMsg(room, `${c === 'w' ? room.white?.name : room.black?.name} declined the takeback.`);
      io.to(room.id).emit('room:state', serializeRoom(room));
    });

    socket.on('room:rematch', (payload: { roomId: string; token?: string }) => {
      const room = rooms.get(String(payload?.roomId || joinedRoomId || '').toUpperCase());
      if (!room || room.status !== 'finished') return;
      const c: RoomColor | null =
        room.white?.token === payload.token ? 'w' : room.black?.token === payload.token ? 'b' : null;
      if (!c) return;
      if (room.rematchOffer && room.rematchOffer !== c) {
        // Swap colors and reset board
        const prevW = room.white;
        room.white = room.black;
        room.black = prevW;
        room.chess = new Chess();
        room.fen = room.chess.fen();
        room.pgn = '';
        room.turn = 'w';
        room.moves = [];
        room.clocks = { w: room.settings.baseMs, b: room.settings.baseMs };
        room.lastMoveAt = Date.now();
        room.result = null;
        room.resultReason = null;
        room.drawOffer = null;
        room.takebackOffer = null;
        room.rematchOffer = null;
        room.status = 'active';
        pushSystemMsg(room, `Rematch started! Colors swapped.`);
        if (room.white?.socketId) io.to(room.white.socketId).emit('room:role', 'w');
        if (room.black?.socketId) io.to(room.black.socketId).emit('room:role', 'b');
      } else {
        room.rematchOffer = c;
        pushSystemMsg(room, `${c === 'w' ? room.white?.name : room.black?.name} offered a rematch.`);
      }
      io.to(room.id).emit('room:state', serializeRoom(room));
    });

    socket.on('disconnect', () => {
      if (!joinedRoomId) return;
      const room = rooms.get(joinedRoomId);
      if (!room) return;
      if (room.white?.socketId === socket.id) {
        room.white.connected = false;
        room.white.socketId = null;
      } else if (room.black?.socketId === socket.id) {
        room.black.connected = false;
        room.black.socketId = null;
      } else {
        room.spectators.delete(socket.id);
      }
      io.to(joinedRoomId).emit('room:state', serializeRoom(room));
    });
  });
}
