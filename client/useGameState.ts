import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import type { BroadcastPayload } from '../shared/types';

/** Live game state. The server sends it on every (re)connect and after every change. */
export function useGameState() {
  const [data, setData] = useState<BroadcastPayload | null>(null);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const socket = io({ reconnectionDelayMax: 2000 });
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('state', setData);
    return () => void socket.close();
  }, []);
  return { data, connected, setData };
}
