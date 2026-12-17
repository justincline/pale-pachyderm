import { giftName, playerName } from '../../shared/describe';
import type { Award, BroadcastPayload } from '../../shared/types';
import { iconFor } from './CategoryChip';

const MEDALS = ['🥇', '🥈', '🥉'];

export default function Leaderboard({ data }: { data: BroadcastPayload }) {
  const board = data.leaderboard!;
  const game = data.game!;
  const who = (id: string) => playerName(data.players, id);
  const gift = (id: string) =>
    game.gifts[id].opened
      ? `${iconFor(data.categories, game.gifts[id].categoryId)} ${giftName(game, id)}`
      : `🎁 #${game.gifts[id].number}, still wrapped`;

  const award = (icon: string, title: string, places: Award, name: (id: string) => string, units: [string, string]) => (
    <section className="award">
      <h2><span aria-hidden>{icon}</span> {title}</h2>
      {places.length ? (
        <ol className="places">
          {places.map(({ rank, value, ids }) => (
            <li key={rank} className={rank === 1 ? 'first' : ''}>
              <span className="medal" role="img" aria-label={`Place ${rank}`}>{MEDALS[rank - 1]}</span>
              <div>
                <ul>{ids.map((id) => <li key={id}>{name(id)}</li>)}</ul>
                <p>{value} {units[value === 1 ? 0 : 1]}{ids.length > 1 ? ' each' : ''}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="nobody">Nobody!</p>
      )}
    </section>
  );

  return (
    <div className="leaderboard">
      <div className="awards">
        {award('🏆', 'Most stolen gift', board.mostStolen, gift, ['steal', 'steals'])}
        {award('🦹', 'Top thief', board.topThief, who, ['steal', 'steals'])}
        {award('😭', 'Most robbed', board.mostRobbed, who, ['robbery', 'robberies'])}
        <section className="award">
          <h2><span aria-hidden>🛡️</span> Untouched</h2>
          {board.untouched.length ? (
            <ul className={board.untouched.length > 4 ? 'many' : ''}>{board.untouched.map((id) => <li key={id}>{gift(id)}</li>)}</ul>
          ) : (
            <p className="nobody">None!</p>
          )}
        </section>
      </div>
      <h2>Who went home with what</h2>
      <ol className="take-home">
        {board.takeHome.map(({ playerId, giftId }) => (
          <li key={playerId}>
            <strong>{who(playerId)}</strong>
            <span>{giftId ? gift(giftId) : 'No gift'}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
