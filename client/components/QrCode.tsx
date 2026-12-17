import { useMemo } from 'react';
import { qrPath } from '../qr';

export default function QrCode({ text, label }: { text: string; label: string }) {
  const { size, d } = useMemo(() => qrPath(text), [text]);
  const box = size + 8;
  return (
    <svg className="qr" role="img" aria-label={label} viewBox={`0 0 ${box} ${box}`} shapeRendering="crispEdges">
      <rect width={box} height={box} style={{ fill: 'var(--paper)' }} />
      <path d={d} style={{ fill: 'var(--ink)' }} />
    </svg>
  );
}
