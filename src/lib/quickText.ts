import { addDays, isTripDate } from './dates'
import { guessKind } from './guessKind'
import { typeForCategory } from './items'
import { findWebLink } from './pageName'
import { toMinutes, toTime } from './times'
import type { ItemType } from './types'

/** What a few typed words, or a short confirmation, say about a plan. */
export interface Quick {
  /** What is left to search for: usually the place's name. */
  query: string
  /** Empty when the text does not say. */
  date: string
  time: string
  endTime: string
  /** The last day of "April 8-11". */
  endDate?: string
  kind?: ItemType
  flightNumber?: string
  confirmation?: string
  party?: number
  link?: string
}

const LONG = 120
/** A pasted message rather than a few words: more than a line or two, not counting links. */
export function isLongText(text: string): boolean {
  const words = text.replace(/https?:\/\/\S+/gi, '').trim()
  return words.length > LONG || words.split(/\n/).filter((line) => line.trim()).length > 2
}

/** Stands where something understood was taken out. */
const GAP = '\u0001'
const MONTHS = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?'
const DAYS = 'mon(?:day)?|tues?(?:day)?|wed(?:nesday|s)?|thu(?:rs?|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?'
const PARTS = 'morning|afternoon|evening|night'
const dayNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
/** Names that end like a day. */
const NAMED_DAY = /\b(?:ruby tuesday|blue monday|black friday|(?:midnight|rising|red|golden|morning|black|setting) sun)\b/gi

/** Airlines by code, without those that are also common words, places or times of day. */
const AIRLINES = new Set('AA AS B6 DL F9 G4 HA NK UA WN SY AC WS PD BA VS LH AF KL IB LX OS SK AY TP EI FR U2 AZ LO TK EK QR EY SQ CX JL NH KE OZ BR CI QF NZ FJ AV CM LA DY VY W6 SN LY SV ET 4Y'.split(' '))
const WORDS_TOO = new Set(['as', 'la', 'to', 'ac', 'is', 'am', 'ha', 'ba', 'os', 'lo', 'ay', 'ci', 'et', 'us', 'dl'])

const pad = (n: number) => String(n).padStart(2, '0')
const numbers: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 }

/** The year that puts a day and month on the trip, or else nearest to it. */
function withYear(month: number, day: number, days: string[], today: string): string {
  const years = [...new Set([...days, today].map((d) => Number(d.slice(0, 4))))]
  const all = [...years, Math.max(...years) + 1].map((y) => `${y}-${pad(month)}-${pad(day)}`).filter(isTripDate)
  return all.find((d) => days.includes(d)) ?? all.find((d) => d >= (days[0] ?? today)) ?? all[0] ?? ''
}

const kindWords: [ItemType, string][] = [
  ['food', 'dinner|lunch|brunch|breakfast|supper|coffee'],
  ['winery', 'wine tasting|tasting'],
  ['cocktails', 'cocktails|drinks|happy hour|nightcap'],
  ['stay', 'check[- ]?in|staying|stay|hotel booking'],
  ['transfer', 'transfer|taxi|train|shuttle|ferry'],
  ['activity', 'hike|tour|walk|visit'],
]

/** Twelve at night: the first minute of the day after the one named. */
const MIDNIGHT = 24
/** Things people do at seven in the morning. A spa, a museum or a show at "7" is in the evening. */
const EARLY = /\b(?:hike|hiking|trail|trailhead|sunrise|run|yoga|surf|surfing|fishing|golf|tee time|balloon|market|bakery|kayak|bike|ride)\b/i

/** A clock hour written without AM or PM, read the way people mean it for this kind of plan. */
function likelyHour(hour: number, hint: string, kind: ItemType | undefined, text = ''): number {
  if (hour === 12 && /night|drinks|cocktails|nightcap/.test(hint)) return MIDNIGHT
  if (hour === 0 || hour > 11) return hour
  if (/morning|breakfast|coffee|check/.test(hint)) return /check/.test(hint) && hour < 7 ? hour + 12 : hour
  if (/dinner|supper|evening|night|drinks|cocktails|happy/.test(hint)) return hour + 12
  if (/lunch|brunch|afternoon/.test(hint)) return hour < 8 ? hour + 12 : hour
  if (kind === 'flight' || kind === 'transfer') return hour
  if (kind === 'activity') return hour < (EARLY.test(text) ? 5 : 8) ? hour + 12 : hour
  if (kind === 'cocktails') return hour + 12
  // Nobody has wine at seven in the morning, and few names say more than "somewhere to eat".
  return hour < (kind === 'food' ? 11 : 9) ? hour + 12 : hour
}

/**
 * Reads the day, the time and the rest out of a few words such as "dinner at Long Table Friday 7".
 * Whatever could be part of a name stays in the query. Weekdays mean a day of the trip.
 */
export function readQuick(text: string, days: string[], today: string): Quick {
  const found: Quick = { query: '', date: '', time: '', endTime: '' }
  const link = findWebLink(text)
  if (link) found.link = link
  let s = ` ${text.replace(link ? /https?:\/\/[^\s<>"]+/gi : GAP, ' ').replace(/[ \t\u00a0\u202f]+/g, ' ')} `
  if (link && text.trim() === link.replace('https://', '')) s = ' '

  // Quoted words are a name, whatever they look like.
  const kept: string[] = []
  const keep = (name: string) => `\u0002${kept.push(name) - 1}\u0002`
  s = s.replace(/[“"]([^”"\n]{2,60})[”"]/g, (_, name: string) => keep(name)).replace(NAMED_DAY, keep)

  /** Takes the first match the reader accepts out of the text. */
  const take = (rule: RegExp, read: (match: RegExpMatchArray) => boolean | void): boolean => {
    for (const match of s.matchAll(new RegExp(rule.source, rule.flags.includes('g') ? rule.flags : `${rule.flags}g`))) {
      if (read(match) === false) continue
      s = `${s.slice(0, match.index)}${GAP}${s.slice(match.index + match[0].length)}`
      return true
    }
    return false
  }

  take(/\b(?:confirmation|confirmed|booking|reservation|record locator|locator|reference|conf|ref|pnr|itinerary)\b\.?((?:\s*(?:number|no\.?|code|id|reference|locator|is|#|:))*)\s*([a-z\d][a-z\d-]{3,})/i, ([, mark, code]) => {
    const real = /\d/.test(code) || (mark && code === code.toUpperCase())
    if (!real || /^20\d\d-\d/.test(code) || /^\d{1,2}(?:am|pm)$/i.test(code) || (!mark && /^\d{1,4}$/.test(code))) return false
    found.confirmation = code
  })
  take(/#\s?([A-Z\d][A-Z\d-]{4,})\b/, ([, code]) => {
    if (found.confirmation) return false
    found.confirmation = code
  })

  const flightWord = /\bflight\b/i.test(s)
  take(/\b(?:flight\s+(?:number\s+|no\.?\s+)?)?([a-z]{2}|[a-z]\d|\d[a-z])\s?(\d{1,4})\b(?![:./]\d|\s*(?:am|pm)\b)/i, ([all, code, number]) => {
    const upper = code.toUpperCase()
    const named = /^flight/i.test(all)
    const sure = named || (AIRLINES.has(upper) && (code === upper || (!WORDS_TOO.has(code.toLowerCase()) && number.length > 1)))
    if (!sure || /^(?:am|pm|at)$/i.test(code)) return false
    found.flightNumber = `${upper} ${number}`
    found.kind = 'flight'
  })
  if (flightWord) {
    found.kind = 'flight'
    s = s.replace(/\bflight\b/i, GAP)
  }

  const people = String.raw`(\d{1,2}|two|three|four|five|six|seven|eight)`
  const count = (n: string) => numbers[n.toLowerCase()] ?? Number(n)
  const setParty = ([, n]: RegExpMatchArray) => {
    if (!count(n) || count(n) > 30) return false
    found.party = count(n)
  }
  void (
    take(new RegExp(String.raw`\b(?:for\s+|(?:table|party|group|reservation)\s+(?:of|for)\s+)?${people}\s+(?:people|persons|guests|adults|pax)\b`, 'i'), setParty) ||
    take(new RegExp(String.raw`\b(?:(?:a\s+)?(?:table|party|group|reservation)\s+(?:of|for)|for)\s+${people}\b(?!\s*(?:[:./]\d|[ap]\.?m\b|o.?clock|nights?|days?|hours?|h\b|min|\d))`, 'i'), setParty)
  )

  let lasts = 0
  take(/\bfor\s+(\d{1,3}(?:\.5)?)\s*(min(?:ute)?s?|h(?:ou)?rs?|h)\b/i, ([, n, unit]) => {
    lasts = Number(n) * (/^h/i.test(unit) ? 60 : 1)
  })

  // Dates, surest first. A weekday beside the date says the same thing, so it goes too.
  const weekdayBefore = String.raw`(?:\b(?:${DAYS})\b\.?,?\s+(?:the\s+)?)?`
  const setDate = (date: string) => {
    if (!isTripDate(date)) return false
    found.date = date
  }
  const monthOf = (name: string) => monthNames.indexOf(name.slice(0, 3).toLowerCase()) + 1
  void (
    take(new RegExp(String.raw`${weekdayBefore}\b(20\d\d)-(\d\d)-(\d\d)(?:T(?=\d))?`, 'i'), ([, y, m, d]) => setDate(`${y}-${m}-${d}`)) ||
    take(new RegExp(String.raw`${weekdayBefore}\b(${MONTHS})\b\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*[-–]\s*(\d{1,2})(?![\d:.]|\s*[ap]\.?m?\b))?(?:,?\s+(20\d\d))?(?![\d:/]|\s*[ap]\.?m\b)`, 'i'), ([, m, d, last, y]) => {
      const date = y ? `${y}-${pad(monthOf(m))}-${pad(Number(d))}` : withYear(monthOf(m), Number(d), days, today)
      const end = last && `${date.slice(0, 8)}${pad(Number(last))}`
      if (end && isTripDate(end) && end > date) found.endDate = end
      return setDate(date)
    }) ||
    take(new RegExp(String.raw`${weekdayBefore}\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(${MONTHS})\b\.?(?:,?\s+(20\d\d))?(?!\s+[a-z])`, 'i'), ([, d, m, y]) =>
      setDate(y ? `${y}-${pad(monthOf(m))}-${pad(Number(d))}` : withYear(monthOf(m), Number(d), days, today))) ||
    take(new RegExp(String.raw`${weekdayBefore}(?<![\d/:.])(\d{1,2})/(\d{1,2})(?:/(20)?(\d\d))?(?![\d/])`, 'i'), ([, a, b, , y]) => {
      const read = (m: number, d: number) => (y ? `20${y}-${pad(m)}-${pad(d)}` : withYear(m, d, days, today))
      const both = [read(Number(a), Number(b)), read(Number(b), Number(a))].filter(isTripDate)
      const date = both.find((d) => days.includes(d)) ?? both[0]
      // "24/7" is no date unless the trip says so.
      return date && (days.includes(date) || !(Number(a) === 24 && Number(b) === 7)) ? setDate(date) : false
    }) ||
    take(/\b(?:today|tonight|tomorrow|tmrw)\b/i, ([word]) => {
      const date = /^to(?:day|night)/i.test(word) ? today : addDays(today, 1)
      // Before the trip, "tomorrow" cannot be a day to plan.
      if (days.includes(date)) found.date = date
    }) ||
    take(new RegExp(String.raw`\b(?:on\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)\b(?=\s*(?:$|[,.;\n${GAP}\d]|at\b|for\b|from\b|@))`, 'i'), ([, d]) => {
      const date = days.find((day) => Number(day.slice(8)) === Number(d))
      return date ? setDate(date) : false
    }) ||
    takeWeekday()
  )

  /** Only where a day is meant: "Sunday in Brooklyn" and "Sun Cafe" are names. */
  function takeWeekday(): boolean {
    const timed = /\d\s*[ap]\.?m\b|\d:\d\d|@\s*\d|\bat\s+\d{1,2}\s*$/i.test(s)
    return take(new RegExp(String.raw`(\b(?:on|this|next)\s+)?\b(${DAYS})\b\.?(?!['’])(?=(.*))`, 'is'), (match) => {
      const [, before, name, after] = match
      // The rest was only looked at, so just the day itself is taken.
      const rest = after.trimStart()
      const start = s.slice(0, match.index).replace(new RegExp(`[${GAP}\\s,]`, 'g'), '') === ''
      const followed = new RegExp(String.raw`^(?:$|[,;:.(@${GAP}\n]|\d{1,2}(?:[:.]\d\d|\s*[ap]\.?m?\b|\s*(?:$|[-–,@${GAP}\n])|\s+(?:at|for|with|to)\b)|(?:at|for|from|until)\s|(?:${PARTS}|noon|lunch|dinner|brunch|breakfast|drinks|tasting)\b)`, 'i').test(rest)
      const word = rest.match(/^\p{L}+/u)?.[0] ?? ''
      const alone = start && !followed
      const isName = /^(?:in|and|&|of)$/i.test(word) || guessKind(word) !== undefined
      if (!before && !followed && !(alone && timed && !isName)) return false
      const wanted = dayNames.indexOf(name.slice(0, 3).toLowerCase())
      const matching = days.filter((d) => new Date(`${d}T00:00:00Z`).getUTCDay() === wanted)
      const date = matching.find((d) => d >= today) ?? matching[0]
      if (!date) return false
      found.date = date
    })
  }

  const hint = s.match(new RegExp(String.raw`(?:\b(?:dinner|supper|lunch|brunch|breakfast|coffee|drinks|cocktails|happy hour|check[- ]?in)|(?:${GAP}\s*|\bin the |\bthis )(?:${PARTS}))\b`, 'i'))?.[0].toLowerCase() ?? (/\btonight\b/i.test(text) ? 'night' : '')
  s = s.replace(new RegExp(String.raw`${GAP}\s*(?:${PARTS})\b|\bin the (?:morning|afternoon|evening)\b`, 'gi'), GAP)

  // The kind of plan. The word goes only where it is not part of a name.
  let kindWord = ''
  for (const [kind, list] of kindWords) {
    if (found.kind) break
    const near = String.raw`(?:reservation\s*|booking\s*)?[${GAP}\s,]*`
    const end = String.raw`(?=\s*$|[\s,]*${GAP}|[\s,]+(?:(?:at|from)\s+|@\s*)?\d{1,2}(?:[:.]\d\d|\s*[ap]\.?m?\b|\s*$|\s*[-–]\s*\d))`
    const filler = new RegExp(String.raw`(?:(?:^|[${GAP}\n,])\s*|\b(?:for|our|have|having)\s+(?:a\s+)?)(?:a\s+|an\s+)?(${list})\b(?:${near}\b(?:at|in|with|@)\s|${end})|${/hike|taxi/.test(list) ? '(?!)' : ''}\s(${list})\b(?:${end}|(?=${near}\b(?:at|with)\s))`, 'i')
    const hit = s.match(filler)
    if (!hit) continue
    kindWord = (hit[1] ?? hit[2]).trim()
    found.kind = kind
    s = s.replace(filler, GAP)
  }
  const named = guessKind(s.replaceAll(GAP, ' '))
  const kind = found.kind ?? (named && typeForCategory(named))

  // Times.
  const clock = String.raw`(\d{1,2})(?:[:.](\d\d))?(?::\d\d)?\s*(a\.?m\.?|p\.?m\.?|[ap])?(?![\p{L}\d])`
  type Clock = [string, string | undefined, string | undefined]
  /** "Saturday night at 12" is the first minute of Sunday. */
  let nextDay = false
  const toClock = ([h, m, half]: Clock, like = ''): string => {
    let hour = Number(h)
    if (hour > 23 || Number(m ?? 0) > 59) return ''
    const suffix = half || like
    if (suffix) {
      if (hour > 12) return half ? '' : `${pad(hour)}:${m ?? '00'}`
      hour = (hour % 12) + (/^p/i.test(suffix) ? 12 : 0)
    } else if (!(h.length === 2 && h[0] === '0')) hour = likelyHour(hour, hint, kind, text)
    if (hour === MIDNIGHT) {
      nextDay = true
      hour = 0
    }
    return `${pad(hour)}:${m ?? '00'}`
  }
  const lead = String.raw`(?:\b(?:at|from|between)\s+|@\s*)?`
  const range = take(new RegExp(String.raw`${lead}(?<![\d/:.#$-])${clock}\s*(?:-|–|—|\bto\b|\buntil\b|\btill\b|\band\b)\s*${clock}`, 'iu'), (m) => {
    const [from, to]: Clock[] = [[m[1], m[2], m[3]], [m[4], m[5], m[6]]]
    if (!from[1] && !from[2] && !to[1] && !to[2]) return false
    let start = toClock(from, from[2] ? '' : to[2])
    const end = toClock(to)
    // "11-2pm" starts in the morning.
    if (start && end && !from[2] && to[2] && kind !== 'flight' && toMinutes(start) > toMinutes(end)) start = toTime((toMinutes(start) + 720) % 1440)
    if (!start || !end) return false
    found.time = start
    found.endTime = end
  })
  const set = (time: string) => {
    if (!time) return false
    found.time = time
  }
  if (!range) {
    void (
      take(new RegExp(String.raw`${lead}(?<![\d/:.#$-])(\d{1,2})(?:[:.](\d\d))?\s?(a\.?m\b\.?|p\.?m\b\.?|(?<=\d)[ap]\b)`, 'iu'), ([, h, m, half]) => set(toClock([h, m, half]))) ||
      take(new RegExp(String.raw`${lead}(?<![\d/:.#$-])(\d{1,2}):(\d\d)(?::\d\d)?(?![\d:])`, 'iu'), ([, h, m]) => set(toClock([h, m, undefined]))) ||
      take(/(?:\bat\s+|@\s*)?\b(\d{1,2})\s*(?:o['’]?\s?clock|ish)\b/i, ([, h]) => set(toClock([h, undefined, undefined]))) ||
      // A bare number is an hour only after "at" or a day, and never before a word: "7 Stones Tavern".
      take(new RegExp(String.raw`(?:\bat\s+|@\s*|${GAP}\s*,?\s*)(\d{1,2})(?=\s*(?:$|[,.;\n${GAP}]|(?:at|on|for|with|in|until)\b))(?![.:]\d)`, 'i'), ([, h]) => set(toClock([h, undefined, undefined]))) ||
      take(new RegExp(String.raw`(?:\bat\s+|@\s*|${GAP}\s*,?\s*)noon\b`, 'i'), () => set('12:00'))
    )
  }

  if (nextDay && found.time.startsWith('00:') && found.date) found.date = addDays(found.date, 1)
  if (found.time && !found.endTime && lasts) found.endTime = toTime((toMinutes(found.time) + lasts) % 1440)

  found.query = tidy(s, kept, text) || (found.flightNumber ? '' : kindWord)
  return found
}

/** What remains, without the little words that led to what was taken out. */
function tidy(rest: string, kept: string[], text: string): string {
  let s = rest
  if (/\n/.test(s.trim()) || s.length > 120 || /\b(?:your|you.re|thank)\b/i.test(s)) s = nameInMail(s, text) ?? s
  const little = String.raw`(?:at|on|by|from|for|in|until|the|and|with|to|is|@|a|reservation|booking)`
  for (let before = ''; before !== s; ) {
    before = s
    s = s
      .replace(new RegExp(String.raw`(?:^|\s)${little}\s*(?=${GAP})`, 'gi'), ' ')
      .replace(new RegExp(String.raw`(?<=${GAP})[\s,;:·–—-]*(?:at|on|in|with|@|for|from|and)\s+(?=\S)`, 'gi'), ' ')
      .replace(new RegExp(String.raw`${GAP}[\s,;:·()–—-]*${GAP}`, 'g'), GAP)
  }
  return s
    .replaceAll(GAP, ' ')
    .replace(/\u0002(\d+)\u0002/g, (_, i: string) => kept[Number(i)])
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:.·()–—-]+|[\s,;:·()–—-]+$/g, '')
    .replace(/^(?:(?:add|go to|visit)\s+|(?:your\s+|my\s+|our\s+)?(?:a\s+)?(?:reservation|booking|table)\s+(?:at|for|with)\s+|@\s*)/i, '')
    .replace(/\s+([,.])/g, '$1')
    .trim()
}

const GREETING = /^(?:hi|hello|dear|thank|thanks|your|you|we|please|see|date|time|party|guests?|confirm|reservation|booking|details|manage|view|cancel|re:|fwd?:)/i
/** The place in a confirmation, which says "your reservation at Long Table is confirmed" or puts the name on a line of its own. */
function nameInMail(rest: string, text: string): string | undefined {
  const said = text.match(/\b(?:reservation|booking|table|tasting|stay|visit|appointment|dinner|lunch)\s+(?:for\s+\w+\s+)?(?:is\s+(?:confirmed\s+)?)?(?:at|with)\s+(?:the\s+(?=the\b))?([\p{Lu}\d][^\n,.!;:]{2,60}?)(?=\s+(?:is|has|on|for|was|are)\b|\s*[\n,.!;:]|\s*$)/u)?.[1]
  if (said) return said
  const lines = rest.split(/\n/).map((l) => l.replaceAll(GAP, ' ').trim())
  return lines.find((l) => l.length > 2 && l.length < 60 && /^\p{Lu}/u.test(l) && !GREETING.test(l) && !/[:@]/.test(l))
}
