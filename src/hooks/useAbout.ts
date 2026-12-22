import { useEffect, useState } from 'react'
import { askAbout, askPhotos } from '../data/worker'
import { loadWiki, knownWiki } from '../data/wiki'
import type { About, PhotoRef } from '../lib/about'
import type { Hours } from '../lib/hours'
import type { Place, PlaceFields } from '../lib/types'
import { isNamed } from '../lib/results'
import type { WikiPage } from '../lib/wiki'
import { keepHours, loadHours } from './useHours'

export type AboutState = 'loading' | 'ready' | 'none' | 'old' | 'offline'
export interface AboutPlace {
  state: AboutState
  about?: About
  /** Also there when the Worker can tell no more than hours. */
  hours?: Hours
  wiki?: WikiPage
  wikiLoading: boolean
}
type Remember = (id: string, changes: Partial<PlaceFields>) => void

/** Google's answers since the app was opened, by place id. Google does not allow keeping them longer. */
const seen = new Map<string, About | null>()
const busy = new Map<string, Promise<About | null>>()
let old = false

function loadAbout(place: Place, remember: Remember): Promise<About | null> {
  const known = seen.get(place.id)
  if (known !== undefined) return Promise.resolve(known)
  if (!isNamed(place)) seen.set(place.id, null)
  if (!isNamed(place)) return Promise.resolve(null)
  const asked = busy.get(place.id) ?? askAbout(place).then((about) => {
    seen.set(place.id, about)
    if (!about) return about
    keepHours(place.id, about)
    if (about.googleId && about.googleId !== place.googleId) remember(place.id, { googleId: about.googleId })
    return about
  }).finally(() => busy.delete(place.id))
  busy.set(place.id, asked)
  return asked
}

/** The hours an older Worker can still give, asked for once per place. */
const oldHours = new Map<string, Promise<Hours | undefined>>()
function loadOldHours(place: Place, remember: Remember) {
  const asked = oldHours.get(place.id) ?? loadHours([place], (id, googleId) => remember(id, { googleId })).then((found) => found.get(place.id))
  oldHours.set(place.id, asked)
  asked.catch(() => oldHours.delete(place.id))
  return asked
}

type Answer = Pick<AboutPlace, 'state' | 'about' | 'hours'>
function now(place: Place | undefined, offline: boolean): Answer {
  if (!place) return { state: 'none' }
  const about = seen.get(place.id)
  if (about) return { state: 'ready', about, hours: about }
  if (about === null) return { state: 'none' }
  return { state: offline ? 'offline' : old ? 'old' : 'loading' }
}

/** What is known about a place that someone opened: from Google Maps through the Worker, and from Wikipedia. */
export function useAbout(place: Place | undefined, offline: boolean, remember: Remember): AboutPlace {
  const [answer, setAnswer] = useState(() => now(place, offline))
  const [wiki, setWiki] = useState(() => (place ? knownWiki(place.id) : null))
  const id = place?.id
  useEffect(() => {
    setAnswer(now(place, offline))
    setWiki(place ? knownWiki(place.id) : null)
    if (!place || offline) return
    let gone = false
    const set = (next: Answer) => gone || setAnswer(next)
    loadWiki(place).then((page) => gone || setWiki(page))
    loadAbout(place, remember).then(
      () => set(now(place, false)),
      (error: { status?: number }) => {
        // 404 is a Worker from before this question. Anything else, such as Google being out of reach, may pass.
        if (error.status === 404) old = true
        set({ state: 'old' })
        loadOldHours(place, remember).then((hours) => set({ state: 'old', hours }), () => undefined)
      },
    )
    return () => {
      gone = true
    }
  }, [id, offline])
  return { ...answer, wiki: wiki ?? undefined, wikiLoading: wiki === undefined && !offline }
}

/** Photo addresses fetched since the app was opened. They stop working after a while. */
const addresses = new Map<string, Promise<string>>()

async function photoUrl(photo: PhotoRef, width: number): Promise<string> {
  const asked = addresses.get(photo.name) ?? askPhotos([photo.name], width).then(([found]) => {
    if (!found) throw new Error('no photo')
    return found.url
  })
  addresses.set(photo.name, asked)
  asked.catch(() => addresses.delete(photo.name))
  return asked
}

/** The address of one photo: undefined while it is on its way, null when there is none. */
export function usePhoto(photo: PhotoRef | undefined, width: number): [string | null | undefined, () => void] {
  const [url, setUrl] = useState<string | null>()
  useEffect(() => {
    let gone = false
    if (!photo) return setUrl(undefined)
    photoUrl(photo, width).then((found) => gone || setUrl(found), () => gone || setUrl(null))
    return () => {
      gone = true
    }
  }, [photo?.name])
  const drop = () => {
    if (photo) addresses.delete(photo.name)
    setUrl(null)
  }
  return [url, drop]
}
