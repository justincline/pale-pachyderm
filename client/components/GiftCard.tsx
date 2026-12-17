import { giftName } from '../../shared/describe';
import type { BroadcastPayload } from '../../shared/types';
import { iconFor } from './CategoryChip';
import StealDots from './StealDots';

interface Props {
  data: BroadcastPayload;
  giftId: string;
  badge?: string;
  off?: boolean;
  effect?: string;
  onClick?: () => void;
}

/** An opened gift, drawn as a gift tag. */
export default function GiftCard({ data, giftId, badge, off, effect, onClick }: Props) {
  const game = data.game!;
  const gift = game.gifts[giftId];
  const holder = data.players.find((p) => p.id === gift.holderId)?.name;
  const body = (
    <>
      <span className="tag-icon" aria-hidden>{iconFor(data.categories, gift.categoryId)}</span>
      <span className="tag-text">
        {/* One very long word is set a little smaller, so it is not split across lines. */}
        <strong className={/\S{12}/.test(giftName(game, giftId)) ? 'long' : undefined}>{giftName(game, giftId)}</strong>
        <span className="tag-holder">{holder}</span>
        {badge && <span className="badge">{badge}</span>}
      </span>
      <StealDots count={gift.stealCount} lockAt={data.event.settings.lockAfterSteals} />
    </>
  );
  const className = `tag${off ? ' off' : ''}${effect ? ` ${effect}` : ''}`;
  return onClick ? (
    <button type="button" className={className} data-tone={gift.number % 5} onClick={onClick}>{body}</button>
  ) : (
    <div className={className} data-tone={gift.number % 5}>{body}</div>
  );
}
