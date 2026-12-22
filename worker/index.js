// The app's small backend. One file, no build step: paste it into the Cloudflare editor to deploy.
const PROJECT = 'travel-planner-fd874'
const ORIGIN = 'https://alexarmstead.github.io'
const KEYS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
const MAX_HOPS = 6
const ROUTES_URL = 'https://api.heigit.org/openrouteservice/v2/directions'
// How far a road or path may be from each end, in meters. Airports and lodges sit well back from the road.
const profiles = { drive: { name: 'driving-car', reach: 2000 }, walk: { name: 'foot-walking', reach: 500 } }

const INBOX_LIMIT = 200

export default {
  async fetch(request, env = {}) {
    const { pathname } = new URL(request.url)
    // The iPhone shortcut is not a web page: it sends a personal key instead of an origin and a sign-in.
    if (pathname === '/save' && request.method === 'POST') return save(request, env.DB)
    if (request.headers.get('Origin') !== ORIGIN) return new Response('Forbidden', { status: 403 })
    if (request.method === 'OPTIONS') return reply(null, 204)
    if (request.method !== 'POST') return reply({ error: 'method' }, 405)
    const uid = await signedInUser(request)
    if (!uid) return reply({ error: 'sign-in' }, 401)
    const body = await request.json().catch(() => null)
    if (pathname === '/resolve') {
      const { url, error } = await resolve(body?.url)
      return url ? reply({ url }) : reply({ error }, 400)
    }
    if (pathname === '/route') return route(body, env.ORS_KEY)
    if (pathname === '/key' || pathname === '/inbox') {
      if (!env.DB) return reply({ error: 'no database' }, 503)
      await prepare(env.DB)
      return pathname === '/key' ? newKey(uid, env.DB) : inbox(uid, body?.done, env.DB)
    }
    return reply({ error: 'not found' }, 404)
  },
}

const prepare = (db) =>
  db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS keys (uid TEXT PRIMARY KEY, hash TEXT NOT NULL UNIQUE)'),
    db.prepare('CREATE TABLE IF NOT EXISTS inbox (id TEXT PRIMARY KEY, uid TEXT NOT NULL, link TEXT NOT NULL, url TEXT NOT NULL)'),
  ])

const toHex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')
const hashOf = async (text) => toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))

/** Makes a person's key and forgets the old one. Only its hash is kept, so it is shown once. */
async function newKey(uid, db) {
  const key = toHex(crypto.getRandomValues(new Uint8Array(20)))
  await db.prepare('INSERT OR REPLACE INTO keys (uid, hash) VALUES (?, ?)').bind(uid, await hashOf(key)).run()
  return reply({ key })
}

/** Drops the links the app has dealt with, then lists the rest. */
async function inbox(uid, done, db) {
  const ids = Array.isArray(done) ? done.filter((id) => typeof id === 'string').slice(0, INBOX_LIMIT) : []
  if (ids.length) await db.batch(ids.map((id) => db.prepare('DELETE FROM inbox WHERE id = ? AND uid = ?').bind(id, uid)))
  const { results } = await db.prepare('SELECT id, link, url FROM inbox WHERE uid = ? ORDER BY rowid').bind(uid).all()
  return reply({ items: results })
}

/** Called by the shortcut. Answers in plain words, because the phone shows them as they are. */
async function save(request, db) {
  const say = (text, status = 200) => new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  if (!db) return say('Trips has no database yet', 503)
  const { key, text } = (await request.json().catch(() => null)) ?? {}
  if (typeof key !== 'string' || typeof text !== 'string') return say('The shortcut is not set up right', 400)
  await prepare(db)
  const owner = await db.prepare('SELECT uid FROM keys WHERE hash = ?').bind(await hashOf(key.trim())).first()
  if (!owner) return say('Trips does not know this key', 401)
  const link = text.slice(0, 4000).match(/https:\/\/\S+/g)?.find((l) => URL.canParse(l) && isMapsUrl(new URL(l)))
  if (!link) return say('That is not a Google Maps link', 400)
  const { url } = await resolve(link)
  if (!url) return say('That link could not be opened', 400)
  const { count } = await db.prepare('SELECT COUNT(*) AS count FROM inbox WHERE uid = ?').bind(owner.uid).first()
  if (count >= INBOX_LIMIT) return say('Open Trips first, too many places are waiting', 429)
  const id = toHex(crypto.getRandomValues(new Uint8Array(10)))
  await db.prepare('INSERT INTO inbox (id, uid, link, url) VALUES (?, ?, ?, ?)').bind(id, owner.uid, link, url).run()
  return say('Saved to Trips')
}

function reply(body, status = 200) {
  return new Response(body && JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': ORIGIN,
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
  })
}

/** Only Google Maps addresses, and only over https. */
export function isMapsUrl(url) {
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return false
  if (url.hostname === 'maps.app.goo.gl') return true
  if (url.hostname === 'goo.gl') return url.pathname.startsWith('/maps/')
  const google = url.hostname.match(/^(www\.|maps\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/)
  return Boolean(google) && (google[1] === 'maps.' || /^\/maps(\/|$)/.test(url.pathname))
}

const parse = (text, base) => (URL.canParse(text, base) ? new URL(text, base) : null)

async function resolve(link) {
  let url = typeof link === 'string' ? parse(link) : null
  if (!url || !isMapsUrl(url)) return { error: 'not a Google Maps link' }
  // What follows a short link only says which app shared it.
  if (url.hostname === 'maps.app.goo.gl') url.search = ''
  for (let hop = 0; hop < MAX_HOPS; hop++) {
    const response = await fetch(url.href, { redirect: 'manual' }).catch(() => null)
    const location = response?.status >= 300 && response.status < 400 && response.headers.get('Location')
    let next = location ? parse(location, url) : null
    // In Europe, Google first asks about cookies and carries the real address along.
    if (next && /^consent\.google\.[a-z.]+$/.test(next.hostname)) next = parse(next.searchParams.get('continue') ?? '')
    if (!next) break
    if (!isMapsUrl(next)) {
      // Past the short link, Google may ask for a robot check. The address before it is still good.
      if (url.hostname.endsWith('goo.gl')) return { error: 'left Google Maps' }
      break
    }
    url = next
  }
  return { url: url.href }
}

const isPoint = (p) => Math.abs(p?.lat) <= 90 && Math.abs(p?.lng) <= 180 && [p.lat, p.lng].every((n) => typeof n === 'number')

/** Time, distance and line between two points, from openrouteservice. The key stays here. */
async function route(body, key) {
  const { from, to, mode } = body ?? {}
  if (!isPoint(from) || !isPoint(to) || !Object.hasOwn(profiles, mode)) return reply({ error: 'bad request' }, 400)
  if (!key) return reply({ error: 'no key' }, 503)
  const { name, reach } = profiles[mode]
  const response = await fetch(`${ROUTES_URL}/${name}/json`, {
    method: 'POST',
    headers: { Authorization: key.trim(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      coordinates: [from, to].map((p) => [p.lng, p.lat]),
      radiuses: [reach, reach],
      instructions: false,
      geometry_simplify: true,
    }),
  }).catch(() => null)
  if (response?.status === 429) return reply({ error: 'busy' }, 429)
  const answer = await response?.json().catch(() => null)
  // Its codes from 2000 to 2099 are about the route itself, such as no road near a point.
  const code = answer?.error?.code
  if (code >= 2000 && code < 2100) return reply({ error: 'no route' }, 404)
  const found = response?.ok && answer?.routes?.[0]
  if (!found) {
    console.error(`openrouteservice answered ${response?.status}`, JSON.stringify(answer?.error))
    return reply({ error: 'routing failed' }, 502)
  }
  const { duration = 0, distance = 0 } = found.summary ?? {}
  return reply({
    minutes: Math.max(1, Math.round(duration / 60)),
    km: Math.round(distance / 100) / 10,
    geometry: found.geometry ?? '',
  })
}

const decode = (part) => Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const decodeJson = (part) => JSON.parse(new TextDecoder().decode(decode(part)))

/** The user id in a Firebase ID token, or null unless its signature and claims are good. */
async function signedInUser(request, now = Date.now() / 1000) {
  try {
    const [head, claims, signature] = request.headers.get('Authorization').replace(/^Bearer /, '').split('.')
    const { alg, kid } = decodeJson(head)
    const { aud, iss, sub, exp, iat } = decodeJson(claims)
    const valid = alg === 'RS256' && aud === PROJECT && iss === `https://securetoken.google.com/${PROJECT}`
    if (!valid || !sub || !(exp > now) || !(iat <= now + 60)) return null
    const { keys } = await fetch(KEYS_URL, { cf: { cacheTtl: 3600, cacheEverything: true } }).then((r) => r.json())
    const jwk = keys.find((k) => k.kid === kid)
    const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
    const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify'])
    const good = await crypto.subtle.verify(algorithm, key, decode(signature), new TextEncoder().encode(`${head}.${claims}`))
    return good ? sub : null
  } catch {
    return null
  }
}
