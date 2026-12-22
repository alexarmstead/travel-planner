import type { Place } from '../lib/types'
import { pickWiki, wikiSearchUrl, type RawWikiPage, type WikiPage } from '../lib/wiki'

/** Pages already looked for since the app was opened, by place id. Null means there is none. */
const seen = new Map<string, WikiPage | null>()
const busy = new Map<string, Promise<WikiPage | null>>()

/** What is known without asking: a page, null for none, undefined for not looked up yet. */
export const knownWiki = (placeId: string) => seen.get(placeId)

/** The Wikipedia page about a place. Failures read as none, and are tried again next time. */
export function loadWiki(place: Place): Promise<WikiPage | null> {
  const known = seen.get(place.id)
  if (known !== undefined) return Promise.resolve(known)
  const asked = busy.get(place.id) ?? look(place).finally(() => busy.delete(place.id))
  busy.set(place.id, asked)
  return asked
}

async function look(place: Place): Promise<WikiPage | null> {
  try {
    const response = await fetch(wikiSearchUrl(place), { signal: AbortSignal.timeout(10_000) })
    if (!response.ok) return null
    const { query } = (await response.json()) as { query?: { pages?: Record<string, RawWikiPage> } }
    const page = pickWiki(place, Object.values(query?.pages ?? {})) ?? null
    seen.set(place.id, page)
    return page
  } catch {
    return null
  }
}
