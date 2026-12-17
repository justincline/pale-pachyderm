export default function StealDots({ count, lockAt }: { count: number; lockAt: number | null }) {
  const label = lockAt === null ? `${count} ${count === 1 ? 'steal' : 'steals'}` : `${count} of ${lockAt} steals`;
  return (
    <span className="dots" aria-label={label} title={label}>
      {lockAt === null ? (
        `${count}×`
      ) : (
        <>
          {'●'.repeat(Math.min(count, lockAt))}
          <span className="unused">{'○'.repeat(Math.max(lockAt - count, 0))}</span>
        </>
      )}
    </span>
  );
}
