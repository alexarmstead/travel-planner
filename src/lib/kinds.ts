import type { Category } from './types'

/** The groups places are sorted into, in the order they are listed. */
export const kinds = ['activity', 'winery', 'food', 'cocktails', 'stay'] as const
export const groupOrder: Category[] = [...kinds, 'transport', 'other']

export const kindNames: Record<Category, string> = {
  activity: 'Activity', winery: 'Winery', food: 'Restaurant', cocktails: 'Cocktails', stay: 'Hotel',
  transport: 'Transport', other: 'Other', sight: 'Activity',
}

/** Sights were a group of their own once; they are activities now. */
export const kindOf = (category: Category): Category => (category === 'sight' ? 'activity' : category)

export const byKind = <T extends { category: Category; name: string }>(a: T, b: T) =>
  groupOrder.indexOf(kindOf(a.category)) - groupOrder.indexOf(kindOf(b.category)) || a.name.localeCompare(b.name)
