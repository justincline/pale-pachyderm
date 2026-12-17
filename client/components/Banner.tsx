import type { ReactNode } from 'react';

export default function Banner({ title, detail, tone = 'turn' }: { title: ReactNode; detail?: ReactNode; tone?: 'turn' | 'robbed' | 'redemption' | 'done' }) {
  return (
    <div className={`banner ${tone}${typeof title === 'string' && title.length > 28 ? ' long' : ''}`} role="status">
      <h1>{title}</h1>
      {detail && <p>{detail}</p>}
    </div>
  );
}
