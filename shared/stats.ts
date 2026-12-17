import type { Award, GameState, Leaderboard } from './types';

function award(counts: Map<string, number>): Award {
  const values = [...new Set(counts.values())].filter((v) => v > 0).sort((a, b) => b - a);
  const places: Award = [];
  let rank = 1;
  for (const value of values) {
    if (rank > 3) break;
    const ids = [...counts].filter(([, n]) => n === value).map(([id]) => id);
    places.push({ rank, value, ids });
    rank += ids.length;
  }
  return places;
}

export function stats(state: GameState): Leaderboard {
  const gifts = Object.entries(state.gifts).sort(([, a], [, b]) => a.number - b.number);
  // Seeded in turn order so tied players list in turn order.
  const thefts = new Map(state.order.map((id) => [id, 0]));
  const robbed = new Map(state.order.map((id) => [id, 0]));
  for (const entry of state.history) {
    if (entry.kind !== 'steal' && entry.kind !== 'swap') continue;
    thefts.set(entry.actor, (thefts.get(entry.actor) ?? 0) + 1);
    robbed.set(entry.victim, (robbed.get(entry.victim) ?? 0) + 1);
  }
  return {
    mostStolen: award(new Map(gifts.map(([id, g]) => [id, g.stealCount]))),
    topThief: award(thefts),
    mostRobbed: award(robbed),
    untouched: gifts.filter(([, g]) => g.stealCount === 0).map(([id]) => id),
    takeHome: state.order.map((playerId) => ({
      playerId,
      giftId: gifts.find(([, g]) => g.holderId === playerId)?.[0] ?? null,
    })),
  };
}
