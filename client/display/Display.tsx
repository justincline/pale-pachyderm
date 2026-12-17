import Logo from '../components/Logo';
import type { CSSProperties } from 'react';
import { describeEntry, giftName, playerName } from '../../shared/describe';
import type { BroadcastPayload } from '../../shared/types';
import GiftCard from '../components/GiftCard';
import Leaderboard from '../components/Leaderboard';
import { useFit } from './useFit';
import { useSounds } from './useSounds';

const SOUND_LABELS = { off: '🔇 Sound off', on: '🔊 Sound on', blocked: '🔇 Tap for sound' };

const BADGES = { locked: '🔒 Locked', noStealBack: '🚫 No steal-back', chainLimit: '✋ No more steals this turn', own: '' };

function Board({ data }: { data: BroadcastPayload }) {
  const game = data.game!;
  const moves = data.validMoves!;
  const ref = useFit<HTMLDivElement>();
  const last = game.history.at(-1);
  // The newest history length is part of the key so a repeat effect on the same gift replays.
  const effect = (giftId: string) => {
    if (!last || !('giftId' in last) || last.giftId !== giftId) return undefined;
    if (last.kind === 'open') return 'flip';
    if (last.kind === 'steal' || last.kind === 'swap') return last.lockedNow ? 'snap' : 'pulse';
    return undefined;
  };
  const card = (giftId: string, badge?: string, off?: boolean) => (
    <GiftCard key={effect(giftId) ? `${giftId}-${game.history.length}` : giftId} data={data} giftId={giftId}
      badge={badge} off={off} effect={effect(giftId)} />
  );
  const offLimits = moves.offLimits.filter((o) => o.reason !== 'own');
  const wrapped = Object.values(game.gifts).filter((g) => !g.opened).sort((a, b) => a.number - b.number);

  return (
    <div className="board" ref={ref}>
      <section className="grabs">
        <h2>{game.phase === 'redemption' ? 'Can swap for' : 'Up for grabs'}</h2>
        <div className="tags">
          {moves.canSteal.map((id) => card(id))}
          {!moves.canSteal.length && <p className="empty">Nothing to steal. {moves.canOpen.length ? 'Open a gift!' : ''}</p>}
        </div>
      </section>
      {offLimits.length > 0 && (
        <section>
          <h2>Off limits</h2>
          <div className="tags">{offLimits.map((o) => card(o.giftId, BADGES[o.reason], true))}</div>
        </section>
      )}
      {wrapped.length > 0 && (
        <section>
          <h2>Still wrapped</h2>
          <div className="tiles">
            {wrapped.map((g) => <div className="wrapped" data-tone={g.number % 5} key={g.number}><span>{g.number}</span></div>)}
          </div>
        </section>
      )}
    </div>
  );
}

function Feed({ data }: { data: BroadcastPayload }) {
  const game = data.game!;
  const entries = game.history.map((entry, i) => ({ entry, i })).slice(-3).reverse();
  return (
    <ul className="feed">
      {entries.map(({ entry, i }) => <li key={i}>{describeEntry(entry, game, data.players)}</li>)}
      {!entries.length && <li>Let the gifting begin!</li>}
    </ul>
  );
}

function Hero({ data }: { data: BroadcastPayload }) {
  const game = data.game!;
  const who = (id: string | null) => playerName(data.players, id);
  const active = who(game.activePlayerId);

  if (game.phase === 'redemption') {
    const held = Object.keys(game.gifts).find((id) => game.gifts[id].holderId === game.activePlayerId);
    return (
      <div className="hero redemption">
        <p className="kicker">Redemption round</p>
        <h1>{active}: swap or keep?</h1>
        {held && <p>{active} is holding the {giftName(game, held)}</p>}
      </div>
    );
  }

  const steal = game.stealsThisTurn > 0 ? [...game.history].reverse().find((h) => h.kind === 'steal') : undefined;
  const next = game.order.slice(game.turnIndex + 1, game.turnIndex + 4).map(who);
  const max = data.event.settings.maxStealsPerTurn;
  return (
    <div className={`hero${steal ? ' robbed' : ''}`} key={game.history.length}>
      {/* Long names shrink so they stay on one line and leave the board room. */}
      <h1 style={{ '--len': active.length + 6 } as CSSProperties}><span>Now up</span> {active}</h1>
      {steal && (
        <p className="shout">
          {who(steal.actor)} just stole from {active}. {active} picks again!
          {max !== null && ` (${game.stealsThisTurn} of ${max} steals)`}
        </p>
      )}
      <p className="next">{next.length ? <>Up next: {next.join(', ')}</> : 'Last turn!'}</p>
    </div>
  );
}

export default function Display({ data, connected }: { data: BroadcastPayload; connected: boolean }) {
  const { game } = data;
  const { state, toggle } = useSounds(game);
  const setupRef = useFit<HTMLDivElement>();
  const finishRef = useFit<HTMLDivElement>();
  return (
    <main className="display">
      <header>
        <Logo />
        <span className="event-name">{data.event.name}</span>
        {game?.phase === 'playing' && <span className="turn">Turn {game.turnIndex + 1} / {game.order.length}</span>}
      </header>

      {!game ? (
        <div className="waiting" ref={setupRef}>
          <h1>Getting ready…</h1>
          <ul>{data.players.map((p) => <li key={p.id}>{p.name}</li>)}</ul>
        </div>
      ) : game.phase === 'finished' ? (
        <div className="finished" ref={finishRef}><Leaderboard data={data} /></div>
      ) : (
        <>
          <Hero data={data} />
          <Board data={data} />
          <Feed data={data} />
        </>
      )}

      {!connected && <div className="reconnecting">reconnecting…</div>}
      <button type="button" className="sound-toggle" aria-pressed={state === 'on'} onClick={toggle}>{SOUND_LABELS[state]}</button>
    </main>
  );
}
