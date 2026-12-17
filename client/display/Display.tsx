import Logo from '../components/Logo';
import type { CSSProperties } from 'react';
import { describeEntry, giftName, playerName } from '../../shared/describe';
import type { BroadcastPayload } from '../../shared/types';
import Leaderboard from '../components/Leaderboard';
import TagWall from '../components/TagWall';
import { tiltFor } from '../components/tags';
import { settingsSummary } from '../admin/Setup';
import { useFit } from './useFit';
import { useReveal } from './useReveal';
import { useSounds } from './useSounds';

const SOUND_LABELS = { off: '🔇 Sound off', on: '🔊 Sound on', blocked: '🔇 Tap for sound' };

function Feed({ data, skip }: { data: BroadcastPayload; skip?: number }) {
  const game = data.game!;
  const entries = game.history.map((entry, i) => ({ entry, i })).filter(({ i }) => i !== skip).slice(-3).reverse();
  return (
    <ul className="feed">
      {entries.map(({ entry, i }) => <li key={i}>{describeEntry(entry, game, data.players)}</li>)}
      {!game.history.length && <li>Let the gifting begin!</li>}
    </ul>
  );
}

/** Sizes the name by its longest word, so long names wrap before they shrink. */
const nameStyle = (name: string) => ({ '--len': Math.max(...name.split(/[\s-]+/).map((w) => w.length)) }) as CSSProperties;

/** Who is up, what just happened, and who is next. */
function Stage({ data }: { data: BroadcastPayload }) {
  const game = data.game!;
  const who = (id: string | null) => playerName(data.players, id);
  const active = who(game.activePlayerId);
  const redemption = game.phase === 'redemption';
  const held = Object.keys(game.gifts).find((id) => game.gifts[id].holderId === game.activePlayerId);
  const stolen = game.stealsThisTurn > 0 ? game.history.findLastIndex((h) => h.kind === 'steal') : -1;
  const steal = game.history[stolen];
  // In a keep-swapping round, the swap that handed the active player their gift.
  const last = game.history.at(-1);
  const passed = redemption && last?.kind === 'swap' ? last : undefined;
  const next = game.order.slice(game.turnIndex + 1, game.turnIndex + 4).map(who);
  const max = data.event.settings.maxStealsPerTurn;

  return (
    <div className="stage">
      <div className={`hero${redemption ? ' redemption' : steal ? ' robbed' : ''}`} key={game.history.length}>
        <p className="kicker">{redemption ? 'Redemption round' : 'Now up'}</p>
        <h1 style={nameStyle(active)}>{active}</h1>
        {redemption && (
          <p className="shout">
            {passed && `${who(passed.actor)} took the ${giftName(game, passed.giftId)}. `}
            Swap or keep?{held && ` ${active} has the ${giftName(game, held)}.`}
          </p>
        )}
        {steal?.kind === 'steal' && (
          <p className="shout">
            {who(steal.actor)} stole the {giftName(game, steal.giftId)} from {active}. {active} picks again.
            {max !== null && ` (${game.stealsThisTurn} of ${max} steals)`}
          </p>
        )}
      </div>
      {!redemption && <p className="next">{next.length ? `Up next: ${next.join(', ')}` : 'Last turn!'}</p>}
      <Feed data={data} skip={stolen >= 0 ? stolen : passed ? game.history.length - 1 : undefined} />
    </div>
  );
}

/** During setup the room can watch the order reshuffle and read the rules. */
function Waiting({ data }: { data: BroadcastPayload }) {
  const ref = useFit<HTMLDivElement>();
  return (
    <div className="waiting" ref={ref}>
      <h1>{data.event.name}</h1>
      <ol className="name-tags">
        {data.players.map((p, i) => (
          <li key={p.id} style={{ '--tilt': `${tiltFor(i + 1)}deg` } as CSSProperties}>
            <span className="order-number">{i + 1}</span> {p.name}
          </li>
        ))}
      </ol>
      <section className="house-rules">
        <h2>House rules</h2>
        <ul>{settingsSummary(data.event.settings).map((line) => <li key={line}>{line}</li>)}</ul>
      </section>
    </div>
  );
}

export default function Display({ data, connected }: { data: BroadcastPayload; connected: boolean }) {
  const { game } = data;
  const { state, toggle } = useSounds(game);
  const reveal = useReveal(game);
  const finishRef = useFit<HTMLDivElement>();
  return (
    <main className="display">
      <header>
        <Logo />
        {/* The waiting screen shows the name large instead. */}
        <span className="event-name">{game && data.event.name}</span>
        <button type="button" className="sound-toggle" aria-pressed={state === 'on'} onClick={toggle}>{SOUND_LABELS[state]}</button>
        {game?.phase === 'playing' && <span className="turn">Turn {game.turnIndex + 1} of {game.order.length}</span>}
      </header>

      {!game ? (
        <Waiting data={data} />
      ) : game.phase === 'finished' ? (
        <div className="finished" ref={finishRef}><Leaderboard data={data} reveal={reveal} /></div>
      ) : (
        <div className={`play-area${Object.keys(game.gifts).length > 20 ? ' dense' : ''}`}>
          <Stage data={data} />
          <TagWall data={data} />
        </div>
      )}

      {!connected && <div className="reconnecting">reconnecting…</div>}
    </main>
  );
}
