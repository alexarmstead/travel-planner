import { useState, type ReactNode } from 'react'
import { usePhoto, type AboutPlace } from '../../hooks/useAbout'
import type { About, PhotoRef } from '../../lib/about'
import { kindOf } from '../../lib/kinds'
import type { Category, Place } from '../../lib/types'
import { KindIcon } from '../Icons'

const WIDTH = 1000
const MORE = 4

/** The picture at the top: from Google Maps, else from Wikipedia, else a band in the place's color. */
export function PlaceHero({ place, category, info }: { place?: Place; category: Category; info: AboutPlace }) {
  const lead = info.about?.photos[0]
  const [url, drop] = usePhoto(lead, WIDTH)
  const [wikiFailed, setWikiFailed] = useState(false)
  // Google only knows a place that has a name or an address, and Wikipedia is likelier to know a sight.
  const waiting = info.state === 'loading' || (Boolean(lead) && url === undefined)
  const image = waiting || url || wikiFailed ? undefined : info.wiki?.image
  const likely = info.state === 'loading' ? Boolean(place?.address || place?.googleId) : waiting || (info.wikiLoading && kindOf(category) === 'activity')
  return (
    <>
      <div className="hero" data-cat={category} data-tall={Boolean(url || image || likely) || undefined}>
        <div className="absolute inset-x-5 bottom-4"><KindIcon kind={category} className="size-9" /></div>
        {url && lead && <PhotoLink photo={lead} about={info.about!}><img src={url} alt="" onError={drop} /></PhotoLink>}
        {image && <img src={image.src} alt="" onError={() => setWikiFailed(true)} />}
      </div>
      {url && info.about && <Photos about={info.about} />}
      {image && <p className="flex min-h-11 items-center text-sm text-muted"><a className="flex min-h-11 items-center underline" href={image.page} target="_blank" rel="noreferrer">Photo from Wikipedia</a></p>}
    </>
  )
}

/** Every photo has to lead to itself on Google Maps. */
const PhotoLink = ({ photo, about, children }: { photo: PhotoRef; about: About; children: ReactNode }) => (
  <a className="block size-full" href={photo.mapsUrl || about.mapsUrl} target="_blank" rel="noreferrer" aria-label="Photo on Google Maps">{children}</a>
)

const full = (url: string) => (url.startsWith('//') ? `https:${url}` : url)

/** Google asks that whoever took a photo is named beside it. */
function Credit({ photo }: { photo: PhotoRef }) {
  if (!photo.by.length) return <span />
  return (
    <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm text-muted">
      Photo by {photo.by.map((by) => (
        <a key={by.name + by.url} className="inline-flex min-h-11 min-w-0 items-center break-words underline" href={full(by.url)} target="_blank" rel="noreferrer">{by.name}</a>
      ))}
    </p>
  )
}

/** The lead photo's credit, and the others once wanted: each one counts against Google's free allowance. */
function Photos({ about }: { about: About }) {
  const [lead, ...rest] = about.photos
  const [shown, setShown] = useState(0)
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <Credit photo={lead} />
        {shown < rest.length && <button className="btn btn-quiet -mr-4 shrink-0" onClick={() => setShown(shown + MORE)}>More photos</button>}
      </div>
      {shown > 0 && (
        <ul aria-label="Photos" className="actions snap-x">
          {rest.slice(0, shown).map((photo) => <li key={photo.name} className="w-60 shrink-0 snap-start scroll-ml-5"><OnePhoto photo={photo} about={about} /></li>)}
        </ul>
      )}
    </div>
  )
}

function OnePhoto({ photo, about }: { photo: PhotoRef; about: About }) {
  const [url, drop] = usePhoto(photo, WIDTH)
  if (url === null) return <div className="grid h-40 place-items-center rounded-lg bg-line/40 text-sm text-muted">Not available</div>
  return (
    <>
      <div className="h-40 overflow-hidden rounded-lg bg-line/40">{url && <PhotoLink photo={photo} about={about}><img className="size-full object-cover" src={url} alt="" onError={drop} /></PhotoLink>}</div>
      {url && <Credit photo={photo} />}
    </>
  )
}
