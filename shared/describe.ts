import type { GameState, HistoryEntry, Player, Settings } from './types';

export const playerName = (players: Player[], id: string | null) => players.find((p) => p.id === id)?.name ?? '?';

export const giftName = (game: GameState, giftId: string) =>
  game.gifts[giftId]?.name ?? `gift #${game.gifts[giftId]?.number ?? '?'}`;

const count = (n: number, settings: Settings) =>
  settings.lockAfterSteals === null ? `(steal #${n})` : `(${n}/${settings.lockAfterSteals})`;

/** One history entry as a sentence, for the display feed and the undo toast. */
export function describeEntry(entry: HistoryEntry, game: GameState, players: Player[]): string {
  const who = (id: string) => playerName(players, id);
  const what = (id: string) => giftName(game, id);
  switch (entry.kind) {
    case 'open':
      return `${who(entry.actor)} opened #${game.gifts[entry.giftId]?.number}: ${what(entry.giftId)}`;
    case 'steal':
      return `${who(entry.actor)} stole the ${what(entry.giftId)} from ${who(entry.victim)} ${count(entry.stealCountAfter, game.settings)}${entry.lockedNow ? ' 🔒 Locked!' : ''}`;
    case 'swap':
      return `${who(entry.actor)} swapped the ${what(entry.givenGiftId)} for ${who(entry.victim)}'s ${what(entry.giftId)}${entry.lockedNow ? ' 🔒 Locked!' : ''}`;
    case 'keep':
      return `${who(entry.actor)} kept the ${what(entry.giftId)}`;
    case 'skip':
      return `${who(entry.actor)} was moved to the end of the order`;
    case 'end':
      return 'The game was ended early';
  }
}
