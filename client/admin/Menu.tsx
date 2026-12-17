import { useState } from 'react';
import { giftName, playerName } from '../../shared/describe';
import type { BroadcastPayload } from '../../shared/types';
import CategoryAdd from '../components/CategoryAdd';
import CategoryChip, { iconFor } from '../components/CategoryChip';
import ShareSheet from '../components/ShareScreen';
import Sheet from '../components/Sheet';
import ThemePicker from '../components/ThemePicker';
import type { Send } from './Admin';

type View = 'menu' | 'theme' | 'gifts' | 'players' | 'skip' | 'end' | 'reset' | 'screens' | { giftId: string };

export default function Menu({ data, send }: { data: BroadcastPayload; send: Send }) {
  const [view, setView] = useState<View | null>(null);
  const [confirm, setConfirm] = useState('');
  const game = data.game!; // Only the first two items are offered before the game starts.
  const close = () => { setView(null); setConfirm(''); };
  const item = (label: string, to: View, disabled = false) => (
    <button type="button" className="wide" disabled={disabled} onClick={() => setView(to)}>{label}</button>
  );
  const waiting = game?.phase === 'playing' ? game.order.slice(game.turnIndex + 1) : [];
  const opened = game ? Object.keys(game.gifts).filter((id) => game.gifts[id].opened) : [];

  let title = 'Menu';
  let body = null;
  if (view === 'menu') {
    body = (
      <>
        <a className="button wide" href="/how-to" target="_blank" rel="noreferrer" onClick={close}>How to run the game</a>
        {item('Screens', 'screens')}
        {game && (
          <>
            {item('Edit a gift', 'gifts', !opened.length)}
            {item('Rename a player', 'players')}
            {item('Change theme', 'theme')}
            {item('Skip a player', 'skip', !waiting.length)}
            {item('End game now', 'end', game.phase === 'finished')}
            {item('Reset everything', 'reset')}
          </>
        )}
      </>
    );
  } else if (view === 'theme') {
    title = 'Change theme';
    body = <ThemePicker value={data.event.theme} onPick={(theme) => void send('PATCH', '/theme', { theme })} />;
  } else if (view === 'gifts') {
    title = 'Edit a gift';
    body = opened.map((id) => (
      <button type="button" key={id} className="wide" onClick={() => setView({ giftId: id })}>
        #{game.gifts[id].number} {iconFor(data.categories, game.gifts[id].categoryId)} {giftName(game, id)}
      </button>
    ));
  } else if (view && typeof view === 'object') {
    const gift = game.gifts[view.giftId];
    title = `Edit gift #${gift.number}`;
    body = gift.opened && (
      <form onSubmit={async (e) => {
        e.preventDefault();
        const name = new FormData(e.currentTarget).get('name');
        if (await send('PATCH', `/gifts/${view.giftId}`, { name })) close();
      }}>
        <label>Name<input name="name" required maxLength={60} defaultValue={gift.name} /></label>
        <div className="chips" role="group" aria-label="Category">
          {data.categories.map((c) => (
            <CategoryChip key={c.id} category={c} selected={c.id === gift.categoryId}
              onClick={() => void send('PATCH', `/gifts/${view.giftId}`, { categoryId: c.id })} />
          ))}
        </div>
        <CategoryAdd data={data} send={send} onAdded={(categoryId) => void send('PATCH', `/gifts/${view.giftId}`, { categoryId })} />
        <button type="submit" className="primary wide">Save name</button>
      </form>
    );
  } else if (view === 'players') {
    title = 'Rename a player';
    body = data.players.map((p) => (
      <input key={`${p.id}${p.name}`} aria-label={`Name for ${p.name}`} defaultValue={p.name} maxLength={60}
        onBlur={(e) => e.target.value.trim() && e.target.value !== p.name && void send('PATCH', `/players/${p.id}`, { name: e.target.value })} />
    ));
  } else if (view === 'skip') {
    title = 'Skip a player';
    body = (
      <>
        <p>Moves them to the end of the order.</p>
        {waiting.map((id) => (
          <button type="button" key={id} className="wide"
            onClick={async () => { close(); await send('POST', '/actions', { type: 'SKIP_PLAYER', playerId: id }); }}>
            Skip {playerName(data.players, id)}
          </button>
        ))}
      </>
    );
  } else if (view === 'end') {
    title = 'End the game now?';
    body = (
      <>
        <p>The leaderboard appears right away. Whoops brings the game back.</p>
        <button type="button" className="primary wide" onClick={async () => { close(); await send('POST', '/actions', { type: 'END_GAME' }); }}>
          End game
        </button>
      </>
    );
  } else if (view === 'reset') {
    title = 'Reset everything';
    body = (
      <form onSubmit={async (e) => {
        e.preventDefault();
        if (confirm === 'RESET' && (await send('POST', '/reset', { confirm }))) close();
      }}>
        <p>Erases the players, gifts, categories and every move. This cannot be undone.</p>
        <label>Type RESET to confirm<input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoCapitalize="characters" /></label>
        <button type="submit" className="primary wide" disabled={confirm !== 'RESET'}>Reset</button>
      </form>
    );
  }

  return (
    <>
      <button type="button" className="icon-button" aria-label="Menu" onClick={() => setView('menu')}>⋯</button>
      {view === 'screens' ? <ShareSheet onClose={close} /> : view && <Sheet title={title} onClose={close}>{body}</Sheet>}
    </>
  );
}
