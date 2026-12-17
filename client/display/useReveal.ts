import { useEffect, useState } from 'react';
import type { GameState } from '../../shared/types';
import { soundFor } from './soundFor';

const ALL = 4;
const STEP_MS = 1800;

/** What a new game state does to the reveal: a step count to jump to, or null to leave it alone. */
export function revealChange(prev: GameState | null | undefined, next: GameState | null, reducedMotion: boolean): number | null {
  if (!reducedMotion && soundFor(prev, next) === 'finish') return 0;
  return next?.phase === 'finished' ? null : ALL;
}

/** How many parts of the finish screen to show (0 to 4). Counts up only when the game finishes in front of us. */
export function useReveal(game: GameState | null): number {
  const [seen, setSeen] = useState<GameState | null | undefined>(undefined);
  const [steps, setSteps] = useState(ALL);

  // Set during render, so the finished screen never flashes up complete first.
  if (game !== seen) {
    setSeen(game);
    const change = revealChange(seen, game, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (change !== null) setSteps(change);
  }

  useEffect(() => {
    if (steps >= ALL) return;
    const timer = setTimeout(() => setSteps((n) => n + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [steps]);

  return steps;
}
