import Logo from '../components/Logo';
import { useState } from 'react';
import type { BroadcastPayload, Settings, StealBack } from '../../shared/types';
import ShareScreen from '../components/ShareScreen';
import Sheet from '../components/Sheet';
import ThemePicker from '../components/ThemePicker';
import type { Send } from './Admin';

interface Row { key: string; id?: string; name: string }
interface Draft { name: string; settings: Settings; players: Row[] }

let keys = 0;
const newRow = (name: string, id?: string): Row => ({ key: `row${++keys}`, id, name });

const fromData = (data: BroadcastPayload): Draft => ({
  name: data.event.name,
  settings: data.event.settings,
  players: data.players.map((p) => newRow(p.name, p.id)),
});

const toBody = (d: Draft) => ({
  name: d.name.trim() || 'Pale Pachyderm',
  settings: d.settings,
  players: d.players.map((p, i) => ({ id: p.id, name: p.name.trim() || `Player ${i + 1}` })),
});

const STEAL_BACK: Record<StealBack, string> = {
  notSameTurn: 'Not in the same turn',
  never: 'Never',
  allowed: 'Right away is fine',
};

export const settingsSummary = (s: Settings) => [
  s.lockAfterSteals === null ? 'Gifts never lock' : `Gifts lock after ${s.lockAfterSteals} steals`,
  `Steal-back: ${STEAL_BACK[s.stealBack].toLowerCase()}`,
  s.maxStealsPerTurn === null ? 'No limit on steals per turn' : `At most ${s.maxStealsPerTurn} steals per turn`,
  s.redemptionRound ? 'Redemption round at the end' : 'No redemption round',
];

function LimitSelect({ value, none, onChange }: { value: number | null; none: string; onChange: (v: number | null) => void }) {
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      {Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
      <option value="">{none}</option>
    </select>
  );
}

export default function Setup({ data, send }: { data: BroadcastPayload; send: Send }) {
  const [draft, setDraft] = useState(() => fromData(data));
  const [count, setCount] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = (next: Draft) => send('PUT', '/setup', toBody(next));
  const change = (next: Draft) => {
    setDraft(next);
    void save(next);
  };
  const setting = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    change({ ...draft, settings: { ...draft.settings, [key]: value } });

  const createPlayers = () => {
    const n = Math.min(Math.max(Math.floor(Number(count)) || 0, 2), 100);
    const players = Array.from({ length: n }, (_, i) => draft.players[i] ?? newRow(`Player ${i + 1}`));
    setCount('');
    change({ ...draft, players });
  };

  const shuffle = async () => {
    setBusy(true);
    if (await save(draft)) {
      const next = await send('POST', '/shuffle');
      if (next) setDraft(fromData(next));
    }
    setBusy(false);
  };

  const start = async () => {
    setBusy(true);
    if (await save(draft)) await send('POST', '/start');
    setBusy(false);
    setConfirming(false);
  };

  const enough = draft.players.length >= 2;
  const s = draft.settings;

  return (
    <main className="setup">
      <header className="admin-header">
        <Logo />
        <h1>Set up the exchange</h1>
        <a className="button" href="/how-to" target="_blank" rel="noreferrer">How to</a>
        <a className="button" href="/display" target="_blank" rel="noreferrer">Open display</a>
        <ShareScreen />
      </header>

      <section>
        <h2>Event name</h2>
        <input aria-label="Event name" value={draft.name} maxLength={80}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })} onBlur={() => void save(draft)} />
      </section>

      <section>
        <h2>Theme</h2>
        <ThemePicker value={data.event.theme} onPick={(theme) => void send('PATCH', '/theme', { theme })} />
      </section>

      <section>
        <h2>Rules</h2>
        <label className="rule">
          <span>Lock a gift after this many steals<small>A locked gift stays with whoever made the last steal.</small></span>
          <LimitSelect value={s.lockAfterSteals} none="Never" onChange={(v) => setting('lockAfterSteals', v)} />
        </label>
        <label className="rule">
          <span>Steal-back<small>When a robbed player may take back the gift they just lost.</small></span>
          <select value={s.stealBack} onChange={(e) => setting('stealBack', e.target.value as StealBack)}>
            {Object.entries(STEAL_BACK).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="rule">
          <span>Steals per turn<small>After this many steals in one turn, the next player must open a gift.</small></span>
          <LimitSelect value={s.maxStealsPerTurn} none="Unlimited" onChange={(v) => setting('maxStealsPerTurn', v)} />
        </label>
        <label className="rule">
          <span>Redemption round<small>The first player gets one last swap or keep, since they never had a chance to steal.</small></span>
          <input type="checkbox" checked={s.redemptionRound} onChange={(e) => setting('redemptionRound', e.target.checked)} />
        </label>
      </section>

      <section>
        <h2>Players ({draft.players.length})</h2>
        <form className="row" onSubmit={(e) => { e.preventDefault(); createPlayers(); }}>
          <input type="number" inputMode="numeric" min={2} max={100} placeholder="How many?" aria-label="Number of players"
            value={count} onChange={(e) => setCount(e.target.value)} />
          <button type="submit" disabled={!count}>Create players</button>
        </form>
        <ul className="rows">
          {draft.players.map((p, i) => (
            <li key={p.key} className="row">
              <input aria-label={`Player ${i + 1} name`} value={p.name} maxLength={60} placeholder={`Player ${i + 1}`}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setDraft({ ...draft, players: draft.players.map((q) => (q.key === p.key ? { ...q, name: e.target.value } : q)) })}
                onBlur={() => void save(draft)} />
              <button type="button" className="icon-button" aria-label={`Remove ${p.name}`}
                onClick={() => change({ ...draft, players: draft.players.filter((q) => q.key !== p.key) })}>✕</button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => change({ ...draft, players: [...draft.players, newRow(`Player ${draft.players.length + 1}`)] })}>
          Add player
        </button>
      </section>

      <section>
        <h2>Gift categories</h2>
        <ul className="rows">
          {data.categories.map((c) => (
            <li key={c.id} className="row">
              <input className="emoji" aria-label={`Emoji for ${c.name}`} defaultValue={c.icon} key={`i${c.icon}`}
                onBlur={(e) => e.target.value !== c.icon && void send('PATCH', `/categories/${c.id}`, { icon: e.target.value })} />
              <input aria-label={`Name of category ${c.name}`} defaultValue={c.name} key={`n${c.name}`} maxLength={24}
                onBlur={(e) => e.target.value !== c.name && void send('PATCH', `/categories/${c.id}`, { name: e.target.value })} />
              <button type="button" className="icon-button" aria-label={`Delete ${c.name}`}
                onClick={() => void send('DELETE', `/categories/${c.id}`)}>✕</button>
            </li>
          ))}
        </ul>
        <form className="row" onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const { icon, name } = Object.fromEntries(new FormData(form));
          if (await send('POST', '/categories', { icon, name })) form.reset();
        }}>
          <input className="emoji" name="icon" required placeholder="🎲" aria-label="New category emoji" />
          <input name="name" required maxLength={24} placeholder="Short name" aria-label="New category name" />
          <button type="submit">Add</button>
        </form>
      </section>

      <section>
        <h2>Turn order</h2>
        {enough ? (
          <ol className="order">
            {draft.players.map((p, i) => <li key={p.key}>{p.name || `Player ${i + 1}`}</li>)}
          </ol>
        ) : (
          <p>Add at least 2 players.</p>
        )}
        <div className="row">
          <button type="button" disabled={!enough || busy} onClick={shuffle}>Shuffle</button>
          <button type="button" className="primary" disabled={!enough || busy} onClick={() => setConfirming(true)}>Start game</button>
        </div>
      </section>

      {confirming && (
        <Sheet title="Start the game?" onClose={() => setConfirming(false)}>
          <p>{draft.players.length} players, {draft.players.length} gifts.</p>
          <ul>{settingsSummary(s).map((line) => <li key={line}>{line}</li>)}</ul>
          <p>Players and rules cannot change once the game starts.</p>
          <button type="button" className="primary wide" disabled={busy} onClick={start}>Start game</button>
        </Sheet>
      )}
    </main>
  );
}
