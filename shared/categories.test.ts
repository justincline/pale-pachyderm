import { describe, expect, it } from 'vitest';
import { EXTRA_CATEGORIES, STARTER_CATEGORIES, extraCategories, findCategory } from './categories';

const saved = (...names: string[]) => names.map((name, i) => ({ id: `c${i}`, name, icon: 'x' }));

describe('categories', () => {
  it('starts with six', () => {
    expect(STARTER_CATEGORIES.map((c) => c.name)).toEqual(['Gift Card', 'Drinks', 'Food', 'Home', 'Gag', 'Other']);
  });
  it('has thirteen extras, none repeating a starter', () => {
    expect(EXTRA_CATEGORIES.map((c) => c.name)).toEqual(
      ['Games', 'Wearable', 'Gadget', 'Nice', 'Books', 'Candles', 'Beauty', 'Kitchen', 'Outdoors', 'Toys', 'Plants', 'Pets', 'Office'],
    );
  });
  it('finds a category whatever the case or spacing', () => {
    expect(findCategory(saved('Books'), '  bOOks ')?.id).toBe('c0');
    expect(findCategory(saved('Books'), 'Toys')).toBeUndefined();
  });
  it('does not offer what the game already has', () => {
    const names = extraCategories(saved('games', 'Nice', 'Drinks')).map((c) => c.name);
    expect(names).not.toContain('Games');
    expect(names).not.toContain('Nice');
    expect(names).toHaveLength(11);
  });
});
