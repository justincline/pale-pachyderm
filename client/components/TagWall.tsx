import type { CSSProperties } from 'react';
import type { BroadcastPayload } from '../../shared/types';
import { useFit } from '../display/useFit';
import GiftCard from './GiftCard';
import { columnsFor, stampFor, tiltFor } from './tags';

/** Every gift has its own hook on the twine, in number order; the wrapped ones wait in a pile below. */
export default function TagWall({ data }: { data: BroadcastPayload }) {
  const game = data.game!;
  const moves = data.validMoves!;
  const ref = useFit<HTMLDivElement>();
  const last = game.history.at(-1);
  const effect = (giftId: string) => {
    if (!last || !('giftId' in last) || last.giftId !== giftId) return undefined;
    if (last.kind === 'open') return 'flip';
    if (last.kind === 'steal' || last.kind === 'swap') return last.lockedNow ? 'snap' : 'pulse';
    return undefined;
  };
  const ids = Object.keys(game.gifts).sort((a, b) => game.gifts[a].number - game.gifts[b].number);
  const wrapped = ids.filter((id) => !game.gifts[id].opened);

  return (
    <div className="wall" ref={ref}>
      <ol className="garland" style={{ '--cols': columnsFor(ids.length) } as CSSProperties}>
        {ids.map((id) => {
          const gift = game.gifts[id];
          const reason = moves.offLimits.find((o) => o.giftId === id)?.reason;
          const stamp = gift.opened ? stampFor(gift, reason, game.phase === 'redemption' ? 'never' : game.settings.stealBack) : undefined;
          const kind = !gift.opened ? 'empty' : `${gift.locked ? 'locked' : ''}${reason === 'own' ? ' own' : ''}`;
          return (
            <li key={id} className={`hang ${kind}`} style={{ '--tilt': `${tiltFor(gift.number)}deg` } as CSSProperties}>
              {gift.opened ? (
                // The newest history length is part of the key so a repeat effect on the same gift replays.
                <GiftCard key={effect(id) ? game.history.length : id} data={data} giftId={id}
                  off={!!reason && reason !== 'own'} effect={effect(id)} />
              ) : (
                <span className="peg">{gift.number}</span>
              )}
              {gift.locked && <span className="knot" aria-hidden><i /></span>}
              {stamp && <span className="stamp">{stamp}</span>}
            </li>
          );
        })}
      </ol>
      {wrapped.length > 0 && (
        <div className={`pile${wrapped.length > 12 ? ' many' : ''}`} aria-label={`${wrapped.length} still wrapped`} role="group">
          {wrapped.map((id) => {
            const n = game.gifts[id].number;
            return (
              <div className="wrapped" data-tone={n % 5} key={id}
                style={{ rotate: `${((n * 37) % 15) - 7}deg`, translate: `0 ${((n * 13) % 5) * 0.14}em` }}>
                <span>{n}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
