import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { Server } from 'socket.io';
import chesscomRouter from './chesscomProxy.js';
import { attachRoomSocketServer, createChallengeRoom, getRoomSummary, listActiveRooms } from './rooms.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

app.use(cors());
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, name: 'OpenBoard', time: Date.now() });
});

// Chess.com public API proxy
app.use('/api/chesscom', chesscomRouter);

// Challenge Rooms REST endpoints
app.get('/api/rooms', (_req, res) => {
  res.json({ rooms: listActiveRooms() });
});

app.post('/api/rooms', (req, res) => {
  const created = createChallengeRoom({
    settings: req.body?.settings || {},
    hostName: req.body?.hostName || 'Player 1',
    hostRating: req.body?.hostRating || 1200,
    hostAvatar: req.body?.hostAvatar,
  });
  res.status(201).json(created);
});

app.get('/api/rooms/:id', (req, res) => {
  const room = getRoomSummary(req.params.id);
  if (!room) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }
  res.json(room);
});

// Attach Socket.IO handlers
attachRoomSocketServer(io);

// Serve production Vite build when present
const distDir = path.resolve(__dirname, '../dist');
app.use(express.static(distDir));
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    res.status(404).json({ error: 'API route not found' });
    return;
  }
  res.sendFile(path.join(distDir, 'index.html'));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[OpenBoard] Server running on http://localhost:${PORT}`);
});
