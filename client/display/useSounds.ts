import { useEffect, useRef, useState } from 'react';
import type { GameState } from '../../shared/types';
import { soundFor } from './soundFor';
import { playSound } from './synth';

const KEY = 'displaySound';

/** Plays a sound for each new move, once someone has turned sound on. */
export function useSounds(game: GameState | null): { state: 'off' | 'on' | 'blocked'; toggle: () => void } {
  const [wanted, setWanted] = useState(() => localStorage.getItem(KEY) === 'on');
  const [running, setRunning] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const prevRef = useRef<GameState | null | undefined>(undefined);
  const state = !wanted ? 'off' : running ? 'on' : 'blocked';

  const context = () => {
    if (!audio.current) {
      const ctx = new AudioContext();
      ctx.onstatechange = () => setRunning(ctx.state === 'running');
      setRunning(ctx.state === 'running');
      audio.current = ctx;
    }
    return audio.current;
  };

  useEffect(() => {
    if (wanted) context(); // Stays suspended until a click if the browser blocks it.
    return () => {
      void audio.current?.close();
      audio.current = null;
    };
  }, []);

  useEffect(() => {
    const sound = soundFor(prevRef.current, game);
    prevRef.current = game;
    if (sound && state === 'on') playSound(audio.current!, sound);
  }, [game]);

  const toggle = () => {
    const on = state !== 'on';
    if (on) void context().resume();
    localStorage.setItem(KEY, on ? 'on' : 'off');
    setWanted(on);
  };

  return { state, toggle };
}
