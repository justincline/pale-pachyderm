import { useState, type KeyboardEvent } from 'react';
import { extraCategories, findCategory } from '../../shared/categories';
import type { BroadcastPayload } from '../../shared/types';
import type { Send } from '../admin/Admin';

const CUSTOM = 'custom';

/** The "More categories" dropdown. Not a form, because it sits inside the gift forms. */
export default function CategoryAdd({ data, send, onAdded }: { data: BroadcastPayload; send: Send; onAdded?: (id: string) => void }) {
  const [custom, setCustom] = useState(false);
  const [icon, setIcon] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const extras = extraCategories(data.categories);

  const add = async (category: { icon: string; name: string }) => {
    let found = findCategory(data.categories, category.name);
    if (!found) {
      setBusy(true);
      const next = await send('POST', '/categories', category);
      setBusy(false);
      if (!next) return; // The error is already on screen; keep what was typed.
      found = findCategory(next.categories, category.name);
    }
    setCustom(false);
    setIcon('');
    setName('');
    if (found) onAdded?.(found.id);
  };

  const ready = icon.trim() && name.trim() && !busy;
  const addCustom = () => { if (ready) void add({ icon, name }); };
  // Enter adds the category rather than submitting the gift form around it.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    addCustom();
  };

  return (
    <>
      <select aria-label="More categories" value={custom ? CUSTOM : ''} disabled={busy}
        onChange={(e) => {
          const { value } = e.target;
          setCustom(value === CUSTOM);
          const extra = extras.find((x) => x.name === value);
          if (extra) void add(extra);
        }}>
        <option value="">More categories…</option>
        {extras.map((c) => <option key={c.name} value={c.name}>{c.icon} {c.name}</option>)}
        <option value={CUSTOM}>✏️ Something else…</option>
      </select>
      {custom && (
        <div className="row">
          <input className="emoji" placeholder="🎲" aria-label="New category emoji" value={icon}
            onChange={(e) => setIcon(e.target.value)} onKeyDown={onKeyDown} />
          <input maxLength={24} placeholder="Short name" aria-label="New category name" value={name}
            onChange={(e) => setName(e.target.value)} onKeyDown={onKeyDown} />
          <button type="button" disabled={!ready} onClick={addCustom}>Add</button>
        </div>
      )}
    </>
  );
}
