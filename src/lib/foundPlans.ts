import type { ReadPlan } from './about'
import { addDays, isTripDate } from './dates'
import { blankItem, changePlace, changeType } from './draft'
import { guessKind } from './guessKind'
import { changeEndTime, hasTwoPlaces, takesReservation, typeForCategory } from './items'
import type { Quick } from './quickText'
import { itemTypes, type Item, type ItemFields, type ItemType, type Place } from './types'

/** A plan read out of a text, with its places when they were found. An empty id means not saved yet. */
export interface FoundPlan extends Omit<ReadPlan, 'type'> {
  type: ItemType
  atPlace?: Place
  toPlace?: Place
}

const texts = ['title', 'place', 'address', 'date', 'time', 'endDate', 'endTime', 'confirmation', 'flightNumber', 'from', 'to', 'notes', 'type'] as const
/** Fills in whatever the Worker left out, so that a half answer is still of use. */
export function wholePlan(raw: Partial<ReadPlan>): ReadPlan {
  const plan = Object.fromEntries(texts.map((key) => [key, typeof raw[key] === 'string' ? raw[key].trim() : ''])) as unknown as ReadPlan
  // A date that does not exist is no date.
  for (const key of ['date', 'endDate'] as const) if (!isTripDate(plan[key])) plan[key] = ''
  return plan
}

const isTime = (text: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(text)
const others: [RegExp, ItemType][] = [
  [/flight/i, 'flight'], [/hotel|lodging|stay|inn/i, 'stay'], [/winery|tasting/i, 'winery'], [/bar|cocktail|drinks/i, 'cocktails'],
  [/restaurant|food|dinner|lunch|breakfast|brunch|cafe/i, 'food'], [/train|bus|car|taxi|ferry|transfer/i, 'transfer'],
]
/** The type the reader gave, whatever words it used, or else what the name suggests. */
export function typeOf(plan: Pick<ReadPlan, 'type' | 'place' | 'title' | 'flightNumber'>): ItemType {
  if (itemTypes.includes(plan.type as ItemType)) return plan.type as ItemType
  if (plan.flightNumber) return 'flight'
  const kind = guessKind(plan.place || plan.title)
  return others.find(([rule]) => rule.test(plan.type))?.[1] ?? (kind ? typeForCategory(kind) : 'activity')
}

/** What was typed, in the same shape as what the Worker reads. */
export function toReadPlan(quick: Quick): ReadPlan {
  const flight = quick.kind === 'flight' || quick.kind === 'transfer'
  const [, from = '', to = ''] = (flight && quick.query.match(/^(?:from\s+)?(.+?)\s+(?:to|→|-|–)\s+(.+)$/i)) || []
  return {
    type: quick.kind ?? '', title: quick.query, place: flight ? '' : quick.query, address: '',
    date: quick.date, time: quick.time, endDate: quick.endDate ?? '', endTime: quick.endTime,
    confirmation: quick.confirmation ?? '', flightNumber: quick.flightNumber ?? '', from, to, notes: partyNote(quick),
  }
}
export const partyNote = ({ party }: Pick<Quick, 'party'>) => (party ? `For ${party} ${party === 1 ? 'person' : 'people'}` : '')

/** The record to save, on a given day. The places must have their ids by now. */
export function planFields(plan: FoundPlan, date: string, items: Item[]): ItemFields {
  const time = isTime(plan.time) ? plan.time : ''
  const start = blankItem({ date, time }, items)
  let fields: ItemFields = { ...start, ...changeType(start, plan.type) }
  if (plan.atPlace) fields = { ...fields, ...changePlace(fields, 'placeId', plan.atPlace) }
  if (plan.toPlace && hasTwoPlaces(plan.type)) fields = { ...fields, ...changePlace(fields, 'toPlaceId', plan.toPlace) }
  const later = isTripDate(plan.endDate) && plan.endDate > date ? plan.endDate : ''
  if (plan.type === 'stay') fields.end = { ...fields.end, date: later || addDays(date, 1), time: isTime(plan.endTime) ? plan.endTime : '' }
  else if (time && isTime(plan.endTime)) fields.end = later ? { ...fields.end, date: later, time: plan.endTime } : changeEndTime(fields, plan.endTime)
  // How long a flight takes is not something to assume.
  else if (hasTwoPlaces(plan.type)) fields.end = { ...fields.end, date: later || date, time: '' }
  const { confirmation, flightNumber, notes } = plan
  return {
    ...fields,
    title: plan.atPlace || (flightNumber && plan.type === 'flight') ? '' : plan.title || plan.place,
    confirmation, flightNumber, notes,
    ...(confirmation && takesReservation(plan.type) && { reserved: true }),
  }
}

/** What to call it before it is a plan. */
export const planName = (plan: FoundPlan): string =>
  plan.flightNumber || plan.atPlace?.name || plan.place || plan.title || [plan.from, plan.to].filter(Boolean).join(' to ')
