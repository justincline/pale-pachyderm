import type { GameState } from '../../shared/types';

export type SoundId = 'start' | 'open' | 'steal' | 'lock' | 'finish';

/** The sound for the change from `prev` to `next`. `prev` is undefined until the page has had a state. */
export function soundFor(prev: GameState | null | undefined, next: GameState | null): SoundId | null {
  if (prev === undefined) return null;
  if (prev === null && next) return 'start';
  if (!prev || !next) return null;
  // Only a single new move makes a noise: not Whoops, edits, or catching up after a reconnect.
  if (next.history.length !== prev.history.length + 1) return null;
  if (next.phase === 'finished') return 'finish';
  const entry = next.history.at(-1)!;
  if (entry.kind === 'open') return 'open';
  if (entry.kind === 'steal' || entry.kind === 'swap') return entry.lockedNow ? 'lock' : 'steal';
  return null;
}
