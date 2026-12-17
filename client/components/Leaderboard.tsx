import type { CSSProperties } from 'react';
import { giftName, playerName } from '../../shared/describe';
import type { Award, BroadcastPayload } from '../../shared/types';
import { iconFor } from './CategoryChip';
import { tiltFor } from './tags';

const MEDALS = [['🥇', '1st'], ['🥈', '2nd'], ['🥉', '3rd']];

/** `reveal` is how many parts to show, in order: most robbed, top thief, most stolen gift, then the rest. */
export default function Leaderboard({ data, reveal = 4 }: { data: BroadcastPayload; reveal?: number }) {
  const board = data.leaderboard!;
  const game = data.game!;
  const who = (id: string) => playerName(data.players, id);
  const gift = (id: string) => `${iconFor(data.categories, game.gifts[id].categoryId)} ${giftName(game, id)}`;
  const shown = (step: number) => (reveal >= step ? 'shown' : 'waiting-turn');
  const untouched = board.untouched.filter((id) => game.gifts[id].opened);
  const unopened = board.untouched.length - untouched.length;
  // More than this and the TV cannot show every tag and name at a readable size, so it trims the extras.
  const big = board.takeHome.length > 16;

  const award = (step: number, title: string, places: Award, name: (id: string) => string, units: [string, string]) => (
    <section className={`award ${shown(step)}`}>
      <header>
        <h2>{title}</h2>
        {places.length > 0 && <span className="unit" aria-hidden>{units[1]}</span>}
      </header>
      {places.length > 0 ? (
        <ol className="places">
          {places.map(({ rank, value, ids }) => {
            const [medal, ordinal] = MEDALS[rank - 1];
            // A long tie shares lines, so it cannot push the TV's text much smaller.
            const crowd = ids.length > 3 || (rank === 1 && (ids.length > 2 || ids.map(name).join('').length > 30));
            return (
              <li key={rank} className={rank === 1 ? 'first' : undefined}>
                <span className="medal" role="img" aria-label={ordinal}>{medal}</span>
                <ul className={crowd ? 'crowd' : undefined}>{ids.map((id) => <li key={id}>{name(id)}</li>)}</ul>
                <span className="value" aria-label={`${value} ${units[value === 1 ? 0 : 1]}${ids.length > 1 ? ' each' : ''}`}>{value}</span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="nobody">Nobody!</p>
      )}
    </section>
  );

  return (
    <div className={`leaderboard${big ? ' big' : ''}`}>
      <div className="awards">
        {award(1, 'Most robbed', board.mostRobbed, who, ['robbery', 'robberies'])}
        {award(2, 'Top thief', board.topThief, who, ['steal', 'steals'])}
        {award(3, 'Most stolen gift', board.mostStolen, gift, ['steal', 'steals'])}
      </div>
      <section className={`homes ${shown(4)}`}>
        <h2>Who went home with what</h2>
        <ol className="take-home">
          {board.takeHome.map(({ playerId, giftId }, i) => (
            <li key={playerId} style={{ '--tilt': `${tiltFor(i + 1)}deg` } as CSSProperties}>
              <span className="to">To {who(playerId)}</span>
              <span className="what">{giftId ? (game.gifts[giftId].opened ? gift(giftId) : 'A wrapped gift') : 'No gift'}</span>
            </li>
          ))}
        </ol>
      </section>
      <section className={`untouched ${shown(4)}`}>
        <h2>Never stolen</h2>
        {untouched.length > 0 && (
          <p>{big ? `${untouched.length} gifts were never stolen.` : untouched.map(gift).join(', ')}</p>
        )}
        {unopened > 0 && <p>{unopened === 1 ? '1 gift was never opened.' : `${unopened} gifts were never opened.`}</p>}
        {!board.untouched.length && <p>None!</p>}
      </section>
    </div>
  );
}
