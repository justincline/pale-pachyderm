import type { Category } from '../../shared/types';

export const iconFor = (categories: Category[], id?: string) => categories.find((c) => c.id === id)?.icon ?? '❓';

export default function CategoryChip({ category, selected, onClick }: { category: Category; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`chip${selected ? ' selected' : ''}`} aria-pressed={selected} onClick={onClick}>
      <span aria-hidden>{category.icon}</span> {category.name}
    </button>
  );
}
