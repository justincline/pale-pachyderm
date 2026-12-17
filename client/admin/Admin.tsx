import { useCallback, useEffect, useRef, useState } from 'react';
import type { BroadcastPayload } from '../../shared/types';
import { api } from '../api';
import Play from './Play';
import Setup from './Setup';

export type Send = (method: Parameters<typeof api>[0], path: string, body?: unknown) => Promise<BroadcastPayload | null>;

interface Props {
  data: BroadcastPayload;
  connected: boolean;
  setData: (data: BroadcastPayload) => void;
}

export default function Admin({ data, connected, setData }: Props) {
  const [toast, setToast] = useState<{ text: string; error: boolean } | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const say = useCallback((text: string, error = false) => setToast({ text, error }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Writes run one at a time so autosaves cannot overtake each other.
  const send = useCallback<Send>((method, path, body) => {
    const result = queue.current.then(async () => {
      try {
        const next = await api(method, path, body);
        setData(next);
        return next;
      } catch (e) {
        say((e as Error).message, true);
        return null;
      }
    });
    queue.current = result;
    return result;
  }, [setData, say]);

  return (
    <div className="admin">
      {!connected && <p className="offline" role="alert">Reconnecting to the server…</p>}
      {data.status === 'setup' ? <Setup data={data} send={send} /> : <Play data={data} send={send} say={say} />}
      {toast && <div className={`toast${toast.error ? ' error' : ''}`} role="status">{toast.text}</div>}
    </div>
  );
}
