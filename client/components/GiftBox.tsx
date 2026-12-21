import { useId, type CSSProperties } from 'react';

/** Box colour and ribbon colour pairs. Each reads on every theme's dark background. */
const PAIRS = [
  ['#c8372d', '#f3d27a'], // red, gold
  ['#2f7d4f', '#f4efe2'], // green, cream
  ['#f4efe2', '#c8372d'], // white, red
  ['#2e5aa8', '#dfe6f2'], // blue, silver
  ['#7a3ff2', '#f7e08a'], // purple, butter
  ['#d9a441', '#7b1f2b'], // gold, burgundy
  ['#e86a92', '#ffffff'], // pink, white
  ['#1f9d8a', '#fff1d0'], // teal, cream
  ['#ef6f5e', '#fff1d0'], // coral, cream
  ['#e8690b', '#fff3d6'], // orange, cream
  ['#b9a6f0', '#5b2bb5'], // lavender, violet
  ['#7fb8e6', '#ffffff'], // sky, white
  ['#86d1ad', '#e8695c'], // mint, coral
  ['#c9a074', '#c8372d'], // kraft, red
] as const;
const RIBBONS = [0.12, 0.17, 0.24, 0.1, 0.2];

/** A cheap integer hash, so neighbouring gift numbers get unrelated looks. */
const mix = (n: number, salt: number) => {
  let x = Math.imul(n + salt * 7919, 2654435761) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 2246822519) >>> 0;
  return (x ^ (x >>> 13)) >>> 0;
};
/** A number from lo to hi, fixed by the gift and the salt. */
const between = (n: number, salt: number, lo: number, hi: number) => lo + ((mix(n, salt) % 1000) / 999) * (hi - lo);
const BOWS = ['single', 'double'] as const;
const PATTERNS = ['dots', 'stripes', 'zigzag'] as const;

/**
 * A pick from m options that never repeats for the next gift number: each run of m numbers is a shuffle
 * of the options, and a clash at the seam between two runs is nudged along.
 */
function pick(n: number, salt: number, m: number): number {
  const at = (i: number) => {
    const run = Math.floor(i / m);
    const order = Array.from({ length: m }, (_, j) => j);
    for (let j = m - 1; j > 0; j--) {
      const k = mix(run * 31 + j, salt) % (j + 1);
      [order[j], order[k]] = [order[k], order[j]];
    }
    return order[((i % m) + m) % m];
  };
  return n > 0 && at(n) === at(n - 1) ? (at(n) + 1) % m : at(n);
}
/** A number from lo to hi in one of `steps` bands, so neighbours differ in size, with some jitter inside the band. */
const spread = (n: number, salt: number, lo: number, hi: number, steps: number) =>
  lo + ((pick(n, salt, steps) + (mix(n, salt + 50) % 1000) / 999) / steps) * (hi - lo);

/** The same gift always looks the same: colours, proportions and bow are fixed by its number. */
export function lookFor(number: number) {
  const [box, ribbon] = PAIRS[pick(number, 1, PAIRS.length)];
  return {
    box,
    ribbon,
    w: Math.round(spread(number, 2, 46, 78, 4)),
    h: Math.round(spread(number, 3, 36, 56, 4)),
    ribbonShare: RIBBONS[pick(number, 4, RIBBONS.length)],
    bow: BOWS[pick(number, 5, BOWS.length)],
    size: between(number, 6, 0.8, 1.2),
    tilt: between(number, 7, -5, 5),
    // Each side of the bow gets its own size and lean, so no bow is quite symmetrical.
    left: { k: between(number, 9, 0.85, 1.15), r: between(number, 10, 14, 32) },
    right: { k: between(number, 11, 0.85, 1.15), r: between(number, 12, 14, 32) },
    flip: mix(number, 8) % 2 === 1,
    // About one box in four has a pattern on the paper.
    pattern: mix(number, 13) % 4 === 0 ? PATTERNS[mix(number, 14) % PATTERNS.length] : undefined,
  };
}

const BOW = 24;
const PAD = 3;
const LID = 10;

/** A loop of ribbon with an open middle, leaning up and to the left from the origin. */
const OUTER = 'M0 0C-1-9-13-17-18-11C-22-6-9-1 0 0Z';
const INNER = 'M-4-3.2C-5-7.6-10.8-11-13.4-8.6C-15-6.6-8.4-4.2-4-3.2Z';
const EDGE = { stroke: '#000', strokeOpacity: 0.14, strokeWidth: 0.6 } as const;

const Ring = ({ ribbon, k, r, mirror }: { ribbon: string; k: number; r: number; mirror?: boolean }) => (
  <g transform={`${mirror ? 'scale(-1 1) ' : ''}rotate(${r}) scale(${k})`}>
    <path d={`${OUTER}${INNER}`} fillRule="evenodd" fill={ribbon} {...EDGE} />
  </g>
);

type Side = { k: number; r: number };

/** The bow, drawn at the origin (the middle of the top of the box): one loop each side, or two. */
function Bow({ kind, ribbon, left, right }: { kind: (typeof BOWS)[number]; ribbon: string; left: Side; right: Side }) {
  const two = kind === 'double';
  return (
    <>
      {two && (
        <>
          <Ring ribbon={ribbon} k={left.k * 1.1} r={left.r - 14} />
          <Ring ribbon={ribbon} k={right.k * 1.1} r={right.r - 14} mirror />
        </>
      )}
      <Ring ribbon={ribbon} k={two ? left.k * 0.95 : left.k * 1.3} r={two ? left.r + 12 : left.r} />
      <Ring ribbon={ribbon} k={two ? right.k * 0.95 : right.k * 1.3} r={two ? right.r + 12 : right.r} mirror />
      <rect x="-3.4" y="-3.4" width="6.8" height="5.4" rx="2" fill={ribbon} {...EDGE} />
    </>
  );
}

/** Dots, diagonal stripes or diagonal zigzags, a shade lighter or darker than the paper. */
function Pattern({ id, kind, box }: { id: string; kind: (typeof PATTERNS)[number]; box: string }) {
  const n = parseInt(box.slice(1), 16);
  const light = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255;
  const ink = light > 0.55 ? '#000' : '#fff';
  const o = light > 0.55 ? 0.07 : 0.1;
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width="9" height="9" patternTransform={kind === 'dots' ? undefined : 'rotate(35)'}>
      {kind === 'dots' && (
        <>
          <circle cx="2.25" cy="2.25" r="1.5" fill={ink} opacity={o} />
          <circle cx="6.75" cy="6.75" r="1.5" fill={ink} opacity={o} />
        </>
      )}
      {kind === 'stripes' && <rect width="9" height="3.6" fill={ink} opacity={o} />}
      {kind === 'zigzag' && <path d="M-1 6L1.25 3L3.5 6L5.75 3L8 6L10 3" fill="none" stroke={ink} strokeOpacity={o} strokeWidth="1.3" />}
    </pattern>
  );
}

/** A wrapped gift: a box with a lid line, a ribbon down the middle and a bow on top. Sized by --s per unit. */
export default function GiftBox({ number, className, style }: { number: number; className?: string; style?: CSSProperties }) {
  const { box, ribbon, w, h, ribbonShare, bow, size, tilt, flip, left, right, pattern } = lookFor(number);
  const patternId = useId();
  const vw = w + PAD * 2;
  const vh = h + BOW;
  const cx = vw / 2;
  const rw = Math.max(6, Math.round(w * ribbonShare));
  return (
    <svg className={`gift-box${className ? ` ${className}` : ''}`} viewBox={`0 0 ${vw} ${vh}`} aria-hidden
      style={{ '--vw': vw, '--vh': vh, ...style } as CSSProperties}>
      {pattern && <defs><Pattern id={patternId} kind={pattern} box={box} /></defs>}
      <rect x={PAD} y={BOW} width={w} height={h} rx="2" fill={box} />
      {pattern && <rect x={PAD} y={BOW} width={w} height={h} rx="2" fill={`url(#${patternId})`} />}
      <rect x={PAD} y={BOW + LID} width={w} height="1.2" fill="#000" opacity="0.16" />
      <rect x={cx - rw / 2} y={BOW} width={rw} height={h} fill={ribbon} />
      <g transform={`translate(${cx} ${BOW + 1}) rotate(${tilt}) scale(${flip ? -size : size} ${size})`}>
        <Bow kind={bow} ribbon={ribbon} left={left} right={right} />
      </g>
    </svg>
  );
}
