import Logo from '../components/Logo';
import { useEffect, useRef, useState } from 'react';
import { giftName, playerName } from '../../shared/describe';
import type { Action, BroadcastPayload } from '../../shared/types';
import Banner from '../components/Banner';
import CategoryAdd from '../components/CategoryAdd';
import CategoryChip from '../components/CategoryChip';
import GiftCard from '../components/GiftCard';
import Leaderboard from '../components/Leaderboard';
import Sheet from '../components/Sheet';
import { stampFor } from '../components/tags';
import type { Send } from './Admin';
import Menu from './Menu';

function OpenSheet({ data, send, giftId, onSave, onClose }: { data: BroadcastPayload; send: Send; giftId: string; onSave: (a: Action) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const ready = name.trim() && categoryId;
  return (
    <Sheet title={`Open gift #${data.game!.gifts[giftId].number}`} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (ready) onSave({ type: 'OPEN', giftId, name, categoryId }); }}>
        <label>
          What is it?
          <input autoFocus required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="chips" role="group" aria-label="Category">
          {data.categories.map((c) => (
            <CategoryChip key={c.id} category={c} selected={c.id === categoryId} onClick={() => setCategoryId(c.id)} />
          ))}
        </div>
        <CategoryAdd data={data} send={send} onAdded={setCategoryId} />
        {/* Stays in view above a phone keyboard. */}
        <div className="save-bar"><button type="submit" className="primary wide" disabled={!ready}>Save</button></div>
      </form>
    </Sheet>
  );
}

export default function Play({ data, send, say }: { data: BroadcastPayload; send: Send; say: (text: string) => void }) {
  const game = data.game!;
  const moves = data.validMoves!;
  const [opening, setOpening] = useState<string | null>(null);
  const [taking, setTaking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Every move, and every Whoops, changes who is up. The banner saying so is at the top, so go back to it.
  const turnMoves = game.history.length;
  const seen = useRef(turnMoves);
  useEffect(() => {
    if (seen.current !== turnMoves) window.scrollTo({ top: 0 });
    seen.current = turnMoves;
  }, [turnMoves]);

  const who = (id: string | null) => playerName(data.players, id);
  const active = who(game.activePlayerId);
  const redemption = game.phase === 'redemption';
  const held = Object.keys(game.gifts).find((id) => game.gifts[id].holderId === game.activePlayerId);

  const act = async (action: Action) => {
    setBusy(true);
    setOpening(null);
    setTaking(null);
    await send('POST', '/actions', action);
    setBusy(false);
  };

  const undo = async () => {
    const undone = data.lastAction;
    setBusy(true);
    setOpening(null);
    setTaking(null);
    if (await send('POST', '/undo')) say(`Undid: ${undone}`);
    setBusy(false);
  };

  const lastSteal = game.stealsThisTurn > 0 ? [...game.history].reverse().find((h) => h.kind === 'steal') : undefined;
  // Gift-number order, as on the TV: nothing jumps when the rules change.
  const opened = Object.keys(game.gifts)
    .filter((id) => game.gifts[id].opened)
    .sort((a, b) => game.gifts[a].number - game.gifts[b].number);
  const max = data.event.settings.maxStealsPerTurn;

  return (
    <main className="play">
      <header className="admin-header">
        <Logo />
        <span className="event-name">{data.event.name}</span>
        <Menu data={data} send={send} />
      </header>

      {game.phase === 'finished' ? (
        <Banner tone="done" title="Game over" detail="Press Whoops to take back the last move." />
      ) : redemption ? (
        <Banner tone="redemption" title={`Redemption: ${active}${game.history.at(-1)?.kind === 'swap' ? '' : ' (first player)'}`}
          detail={held ? `${active} has the ${giftName(game, held)}. Swap it, or keep it.` : undefined} />
      ) : lastSteal ? (
        <Banner tone="robbed" title={`${active} was robbed`}
          detail={max === null ? `Turn ${game.turnIndex + 1} of ${game.order.length}` : `${game.stealsThisTurn} of ${max} steals used this turn`} />
      ) : (
        <Banner title={`${active}'s turn`} detail={`Turn ${game.turnIndex + 1} of ${game.order.length}`} />
      )}

      {redemption && (
        <button type="button" className="primary wide keep" disabled={busy} onClick={() => act({ type: 'KEEP' })}>Keep my gift</button>
      )}

      {moves.canOpen.length > 0 && (
        <section>
          <h2>Open a gift</h2>
          <div className="wrapped-grid">
            {moves.canOpen.map((id) => (
              <button type="button" key={id} className="wrapped" data-tone={game.gifts[id].number % 5} disabled={busy} aria-label={`Open gift ${game.gifts[id].number}`}
                onClick={() => setOpening(id)}>
                <span>{game.gifts[id].number}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {game.phase === 'finished' ? (
        <Leaderboard data={data} />
      ) : (
        <section>
          <h2>{redemption ? 'Swap with' : 'Steal'}</h2>
          {!opened.length && <p>Nothing has been opened yet.</p>}
          <div className="tag-list">
            {opened.map((id) => {
              const off = moves.offLimits.find((o) => o.giftId === id);
              return (
                <GiftCard key={id} data={data} giftId={id} off={!!off}
                  badge={off && (stampFor(game.gifts[id], off.reason, redemption ? 'never' : game.settings.stealBack) ?? 'Already theirs')}
                  onClick={off || busy ? undefined : () => setTaking(id)} />
              );
            })}
          </div>
        </section>
      )}

      {opening && moves.canOpen.includes(opening) && (
        <OpenSheet data={data} send={send} giftId={opening} onSave={act} onClose={() => setOpening(null)} />
      )}
      {taking && moves.canSteal.includes(taking) && (
        <Sheet title={redemption ? 'Confirm swap' : 'Confirm steal'} onClose={() => setTaking(null)}>
          <p className="question">
            {redemption
              ? `${active} swaps the ${held && giftName(game, held)} for ${who(game.gifts[taking].holderId)}'s ${giftName(game, taking)}?`
              : `${active} steals the ${giftName(game, taking)} from ${who(game.gifts[taking].holderId)}?`}
          </p>
          <button type="button" autoFocus className="primary wide" disabled={busy}
            onClick={() => act({ type: redemption ? 'SWAP' : 'STEAL', giftId: taking })}>
            {redemption ? 'Swap' : 'Steal'}
          </button>
        </Sheet>
      )}

      <div className="bottom-bar">
        <button type="button" className="whoops" disabled={busy || !data.lastAction} onClick={undo}>↶ Whoops</button>
        <p>{data.lastAction ? `Undo: ${data.lastAction}` : 'Nothing to undo yet'}</p>
      </div>
    </main>
  );
}
