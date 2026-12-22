import type { Hours } from './hours'

/** Words Google's AI wrote. They must be shown whole, with the disclosure under them and both links. */
export interface AiSummary {
  text: string
  /** Shown exactly as given, such as "Summarized with Gemini". */
  disclosure: string
  /** Where to report the summary. */
  flagUrl: string
}

export interface PhotoRef {
  /** Google's name for the photo. It expires, so it is never kept. */
  name: string
  width: number
  height: number
  /** Whoever took it, who must be named wherever it shows. */
  by: { name: string; url: string }[]
  /** The photo on Google Maps, which every photo must link to. */
  mapsUrl?: string
}

/** What Google Maps says about a place. Shown beside the words "Google Maps", and never saved. */
export interface About extends Hours {
  googleId: string
  /** The place on Google Maps. */
  mapsUrl: string
  /** "Wine bar" */
  kind: string
  rating?: number
  ratings?: number
  /** "$$" or "$30-50" */
  price: string
  /** A sentence from Google's editors. */
  summary: string
  ai?: AiSummary
  reviews?: AiSummary & { url: string }
  /** Short facts, such as "Outdoor seating" or "Takes reservations". */
  traits: string[]
  phone: string
  /** The number with its country code, for calling from abroad. */
  dial?: string
  website: string
  photos: PhotoRef[]
  /** A browser key for Google's own map of the place, when one is set up. */
  embedKey?: string
}

/** What a web page says about itself. */
export interface PageFacts {
  url: string
  title: string
  description: string
  site: string
  /** A schema.org type, such as "Restaurant", "Winery", "Hotel" or "Event". */
  kind: string
  address: string
  lat?: number
  lng?: number
  phone: string
  /** For an event or a booking: "2030-01-02" and "19:00", or empty. */
  date: string
  time: string
}

/** A plan read out of pasted text. Anything not in the text is empty. */
export interface ReadPlan {
  type: string
  title: string
  place: string
  address: string
  date: string
  time: string
  endDate: string
  endTime: string
  confirmation: string
  flightNumber: string
  from: string
  to: string
  notes: string
}
