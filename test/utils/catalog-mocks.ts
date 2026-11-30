import type { CatalogProblem } from '@/shared/catalog';

export const testCatalog: CatalogProblem[] = [
  {
    frontendId: '1',
    slug: 'two-sum',
    title: 'Two Sum',
    difficulty: 'easy',
    isPaidOnly: false,
    sources: ['neetcode.io'],
  },
  {
    frontendId: '2',
    slug: 'add-two-numbers',
    title: 'Add Two Numbers',
    difficulty: 'medium',
    isPaidOnly: false,
    sources: ['neetcode.io'],
  },
  {
    frontendId: '3',
    slug: 'longest-substring',
    title: 'Longest Substring',
    difficulty: 'medium',
    isPaidOnly: false,
    sources: ['neetcode.io'],
  },
];
