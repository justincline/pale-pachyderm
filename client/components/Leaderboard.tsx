import type { CSSProperties } from 'react';
import { giftName, playerName } from '../../shared/describe';
import type { Award, BroadcastPayload } from '../../shared/types';
import { iconFor } from './CategoryChip';
import { tiltFor } from './tags';

const ORDINALS = ['1st', '2nd', '3rd'];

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

  const award = (step: number, title: string, places: Award, name: (id: string) => string, units: [string, string]) => {
    const tally = (value: number, ids: string[]) => `${value} ${units[value === 1 ? 0 : 1]}${ids.length > 1 ? ' each' : ''}`;
    const [first, ...rest] = places;
    return (
      <section className={`award ${shown(step)}`}>
        <h2>{title}</h2>
        {first ? (
          <>
            <ul className={`winner${first.ids.length > 2 || first.ids.map(name).join('').length > 30 ? ' crowd' : ''}`}>{first.ids.map((id) => <li key={id}>{name(id)}</li>)}</ul>
            <p className="tally">{tally(first.value, first.ids)}</p>
            {rest.map(({ rank, value, ids }) => (
              <p className="runner" key={rank}>{ORDINALS[rank - 1]}: {ids.map(name).join(', ')} ({tally(value, ids)})</p>
            ))}
          </>
        ) : (
          <p className="winner">Nobody!</p>
        )}
      </section>
    );
  };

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
