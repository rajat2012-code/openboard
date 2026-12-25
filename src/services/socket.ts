import { io, Socket } from 'socket.io-client';
import { apiUrl, BACKEND_URL } from '../config';

let sharedSocket: Socket | null = null;

export function getSocket(): Socket {
  if (!sharedSocket) {
    sharedSocket = io(BACKEND_URL || undefined, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return sharedSocket;
}

export async function createChallengeRoomApi(payload: {
  hostName: string;
  hostRating: number;
  hostAvatar?: string;
  settings: {
    baseMs: number;
    incrementMs: number;
    timeControlLabel: string;
    hostColor: 'w' | 'b' | 'random';
    allowTakebacks: boolean;
    allowSpectators: boolean;
    allowChat: boolean;
  };
}) {
  const res = await fetch(apiUrl('/api/rooms'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create challenge room');
  return res.json();
}

export async function listActiveRoomsApi() {
  try {
    const res = await fetch(apiUrl('/api/rooms'));
    if (!res.ok) return [];
    const data = await res.json();
    return data.rooms || [];
  } catch {
    return [];
  }
}

export function getRoomTokenKey(roomId: string) {
  return `openboard:room-token:${roomId.toUpperCase()}`;
}
