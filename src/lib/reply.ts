import { addDays, dayNumber, formatDay } from './dates'
import type { Check } from './checks'
import type { Gap } from './gaps'
import { weekdayName } from './hours'
import { typeForCategory } from './items'
import type { Span } from './spans'
import { fallbackPicks, type DayInfo, type HoursMap, type Pick } from './suggest'
import { formatTime, toMinutes } from './times'
import type { Place } from './types'

/** "Remember: no wineries before noon" is kept as it is, without asking anyone. */
export const toRemember = (text: string) =>
  text.match(/^\s*remember(?:\s+that)?\s*[:–—-]\s*(\S[\s\S]*)$/i)?.[1].trim().replace(/^\p{Ll}/u, (letter) => letter.toUpperCase())

/** Whether a message asks for something that is not saved yet. With nothing saved, everything does. */
export const wantsIdeas = (text: string, places: Place[]) =>
  !places.length || /\b(ideas?|find|new|recommend\w*|somewhere|something|anything|else|where|what (should|could|can))\b/i.test(text)

/** "Saturday", or "Sat, Apr 10" on a trip long enough to have two. */
export const dayName = (date: string, days: string[]) => (days.length <= 7 ? weekdayName(date) : formatDay(date))

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
/** The trip day a message is about, if it names one. */
export function dayIn(text: string, days: string[], today: string): string | undefined {
  const said = text.toLowerCase()
  const [, month, number] = said.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b/) ?? []
  if (month) return days.find((d) => Number(d.slice(5, 7)) === MONTHS.indexOf(month) + 1 && dayNumber(d) === Number(number))
  if (/\btoday\b|\btonight\b/.test(said)) return days.find((d) => d === today)
  if (/\btomorrow\b/.test(said)) return days.find((d) => d === addDays(today, 1))
  return days.find((d) => {
    const name = weekdayName(d).toLowerCase()
    return new RegExp(`\\b(${name}|${name.slice(0, 3)}|${name.slice(0, 4)}|${name.slice(0, 5)})\\b`).test(said)
  })
}

interface Known {
  days: DayInfo[]
  places: Place[]
  hours?: HoursMap
  taken: ReadonlyMap<string, Span[]>
  checks: Check[]
  gaps: Gap[]
  today: string
}
export interface Reply {
  text: string
  picks: Pick[]
  /** True when the message was not understood, and this is only what is known anyway. */
  guess?: boolean
}

const list = (lines: string[], most = 5) => [...lines.slice(0, most), lines.length > most ? `and ${lines.length - most} more` : ''].filter(Boolean).join('\n')
const gapText = ({ date, from, to }: Gap) => `${formatDay(date)}: free ${formatTime(from)} – ${formatTime(to)}`
export const checkText = ({ date, text }: Check) => [date && formatDay(date), text].filter(Boolean).join(': ')

const kindsAsked: [RegExp, string][] = [
  [/\b(dinner|lunch|eat|restaurants?|food|meals?)\b/, 'food'],
  [/\b(wine|winer(y|ies)|tastings?)\b/, 'winery'],
  [/\b(cocktails?|drinks?|bars?)\b/, 'cocktails'],
]

/** What can be said without the assistant: an arrangement by distance and hours, the free time, or what needs a look. */
export function localReply(text: string, { days, places, hours, taken, checks, gaps, today }: Known): Reply | undefined {
  const said = text.toLowerCase()
  const date = dayIn(text, days.map((d) => d.date), today)
  const on = <T extends { date?: string }>(entries: T[]) => (date ? entries.filter((e) => e.date === date) : entries)
  const asksFree = /\b(free|gaps?|spare|open time)\b/.test(said)
  const asksChecks = /\b(missing|check|left to|to do|todo|book(ed)?|reserv\w*|forg\w+|ready|overlap\w*|problems?)\b/.test(said)

  if (!asksFree && !asksChecks && /\b(suggest|plan|arrange|organi[sz]e|fit|fill|find|add|schedule|put|where|what)\b/.test(said)) {
    const named = places.filter((p) => said.includes(p.name.toLowerCase()))
    const kind = kindsAsked.find(([asked]) => asked.test(said))?.[1]
    const wanted = named.length ? named : kind ? places.filter((p) => typeForCategory(p.category) === kind) : places
    const within = date ? days.filter((d) => d.date === date) : days
    const picks = fallbackPicks(within, wanted, hours, taken)
      .filter((p) => !kind || named.length || !/\b(dinner|lunch)\b/.test(said) || (/\bdinner\b/.test(said) ? toMinutes(p.time) >= 990 : toMinutes(p.time) < 990))
    const fit = date && !named.length ? picks.slice(0, kind ? 1 : 5) : picks
    if (fit.length) return { text: 'This goes by distance, kind and opening hours.', picks: fit }
    if (wanted.length) return { text: named.length ? 'I found no good time for that.' : 'I found no room for the places you saved.', picks: [] }
  }
  // What rests on Google's hours is shown, never written into a chat that is saved.
  const [free, open] = [on(gaps), on(checks.filter((c) => c.kind !== 'shut'))]
  const guess = !asksFree && !asksChecks
  if (!asksFree && open.length) return { text: `Worth a look:\n${list(open.map(checkText))}`, picks: [], guess }
  if (free.length && !asksChecks) return { text: list(free.map(gapText)), picks: [], guess }
  if (asksFree) return { text: 'No free stretch of two hours or more.', picks: [] }
  if (asksChecks) return { text: 'Nothing needs a look.', picks: [] }
  return undefined
}

interface Trip {
  days: string[]
  day: string
  today: string
  places: Place[]
  taken: ReadonlyMap<string, Span[]>
  gaps: Gap[]
  movable: number
}
const MOST = 4
const NAME = 28

/** Things worth asking for, made from the trip as it is. */
export function starters({ days, day, today, places, taken, gaps, movable }: Trip): string[] {
  const ahead = (day ? [day] : days).filter((d) => d >= today || d === day)
  // A trip that is over needs no plans.
  if (!ahead.length) return []
  const free = (d: string) => gaps.filter((g) => g.date === d).reduce((sum, g) => sum + toMinutes(g.to) - toMinutes(g.from), 0)
  const emptiest = [...ahead].sort((a, b) => free(b) - free(a))[0]
  const noDinner = ahead.find((d) => {
    const spans = taken.get(d) ?? []
    return !spans.some((s) => (s.type === 'food' && s.to > 1050) || (s.from < 1200 && s.to > 1110))
  })
  const place = places.find((p) => p.name && p.name.length <= NAME)
  return [
    places.length > 0 && !day && 'Suggest a plan',
    emptiest && free(emptiest) >= 240 && `Plan ${dayName(emptiest, days)}`,
    place && `Fit in ${place.name}`,
    noDinner && `Find dinner for ${dayName(noDinner, days)}`,
    movable > 2 && 'Move things closer together',
  ].filter((s) => typeof s === 'string').slice(0, MOST)
}
