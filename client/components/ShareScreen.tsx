import { useEffect, useState } from 'react';
import { screenUrls } from '../screenUrls';
import QrCode from './QrCode';
import Sheet from './Sheet';

const SCREENS = [
  { path: '/display', name: 'TV display' },
  { path: '/admin', name: 'Admin' },
] as const;

/** Mounted only while the sheet is open, so the addresses are fetched fresh each time. */
function ShareSheet({ onClose }: { onClose: () => void }) {
  const [hosts, setHosts] = useState<string[]>([]);
  const [path, setPath] = useState<'/display' | '/admin'>('/display');
  const [index, setIndex] = useState(0);

  useEffect(() => {
    fetch('/api/addresses')
      .then((res) => res.json())
      .then((body) => Array.isArray(body?.hosts) && setHosts(body.hosts))
      .catch(() => {}); // Keep the address this page was opened on.
  }, []);

  const urls = screenUrls(hosts, location, path);
  const url = urls[index] ?? urls[0];
  const host = new URL(url).hostname;
  const screen = SCREENS.find((s) => s.path === path)!;

  const chip = (key: string, label: string, selected: boolean, onClick: () => void) => (
    <button type="button" key={key} className={`chip${selected ? ' selected' : ''}`} aria-pressed={selected} onClick={onClick}>
      {label}
    </button>
  );

  return (
    <Sheet title="Open on another screen" onClose={onClose}>
      <div className="chips" role="group" aria-label="Screen">
        {SCREENS.map((s) => chip(s.path, s.name, s.path === path, () => { setPath(s.path); setIndex(0); }))}
      </div>
      {urls.length > 1 && (
        <div className="chips" role="group" aria-label="Network address">
          {urls.map((u, i) => chip(u, new URL(u).hostname, u === url, () => setIndex(i)))}
        </div>
      )}
      <QrCode text={url} label={`QR code for the ${screen.name} address`} />
      <p className="qr-url">{url}</p>
      {(host === 'localhost' || host.startsWith('127.')) && (
        <p>This address only works on this computer. Connect it to Wi-Fi or a network cable first.</p>
      )}
    </Sheet>
  );
}

export default function ShareScreen() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Show QR</button>
      {open && <ShareSheet onClose={() => setOpen(false)} />}
    </>
  );
}
