/** The categories a new game starts with, and the ready-made ones it can add from. */
export const STARTER_CATEGORIES = [
  { icon: '🎁', name: 'Gift Card' },
  { icon: '🍷', name: 'Drinks' },
  { icon: '🍫', name: 'Food' },
  { icon: '🏠', name: 'Home' },
  { icon: '😂', name: 'Gag' },
  { icon: '❓', name: 'Other' },
];

export const EXTRA_CATEGORIES = [
  { icon: '🎮', name: 'Games' },
  { icon: '👕', name: 'Wearable' },
  { icon: '🔧', name: 'Gadget' },
  { icon: '✨', name: 'Nice' },
  { icon: '📚', name: 'Books' },
  { icon: '🕯️', name: 'Candles' },
  { icon: '🧴', name: 'Beauty' },
  { icon: '🍳', name: 'Kitchen' },
  { icon: '🏕️', name: 'Outdoors' },
  { icon: '🧸', name: 'Toys' },
  { icon: '🪴', name: 'Plants' },
  { icon: '🐾', name: 'Pets' },
  { icon: '📎', name: 'Office' },
];

const key = (name: string) => name.trim().toLowerCase();

export const findCategory = <T extends { name: string }>(categories: T[], name: string): T | undefined =>
  categories.find((c) => key(c.name) === key(name));

export const extraCategories = (categories: { name: string }[]) =>
  EXTRA_CATEGORIES.filter((extra) => !findCategory(categories, extra.name));
