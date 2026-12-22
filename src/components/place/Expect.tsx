import type { AboutPlace } from '../../hooks/useAbout'
import type { AiSummary } from '../../lib/about'
import { GoogleName } from '../plan/GoogleMapsLink'

const ABOUT_SUMMARIES = 'https://support.google.com/local-listings/answer/9851099'

/** What a visit is like, in the words of Google Maps and Wikipedia. */
export function Expect({ info }: { info: AboutPlace }) {
  const { about, wiki } = info
  const google = about && (about.summary || about.traits.length || about.ai || about.reviews)
  if (!google && !wiki) return null
  return (
    <section aria-label="What to expect" className="space-y-5 border-t border-line pt-5">
      <h3 className="font-serif text-xl">What to expect</h3>
      {about && google && (
        <div className="space-y-4">
          {about.summary && <p className="text-lg leading-snug">{about.summary}</p>}
          {about.traits.length > 0 && (
            <ul aria-label="Good to know" className="flex flex-wrap gap-1.5">
              {about.traits.map((trait) => <li key={trait} className="rounded-full bg-line/45 px-3 py-1 text-sm">{trait}</li>)}
            </ul>
          )}
          {about.ai && <Summary summary={about.ai} />}
          {about.reviews && <Summary summary={about.reviews} heading="Review summary" reviews={about.reviews.url} />}
          <p><GoogleName /></p>
        </div>
      )}
      {wiki && (
        <div>
          <p className="leading-relaxed">{wiki.extract}</p>
          <OutLink href={wiki.url}>Wikipedia</OutLink>
        </div>
      )}
    </section>
  )
}

/** Google's AI text as Google requires it: whole, with its disclosure right under it, and both links. */
function Summary({ summary, heading, reviews }: { summary: AiSummary; heading?: string; reviews?: string }) {
  return (
    <div>
      {heading && <h4 className="pb-1 font-semibold">{heading}</h4>}
      <p className="leading-relaxed whitespace-pre-line">{summary.text}</p>
      <p className="pt-1 text-sm text-muted">{summary.disclosure}</p>
      <p className="flex flex-wrap gap-x-5">
        {reviews && <OutLink href={reviews}>See reviews</OutLink>}
        <OutLink href={ABOUT_SUMMARIES}>About this summary</OutLink>
        {summary.flagUrl && <OutLink href={summary.flagUrl}>Report summary</OutLink>}
      </p>
    </div>
  )
}

const OutLink = ({ href, children }: { href: string; children: string }) => (
  <a className="inline-flex min-h-11 items-center text-sm text-accent underline underline-offset-3" href={href} target="_blank" rel="noreferrer">{children}</a>
)
