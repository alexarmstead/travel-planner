// The app's small backend. One file, no build step: paste it into the Cloudflare editor to deploy.
const PROJECT = 'travel-planner-fd874'
const ORIGIN = 'https://alexarmstead.github.io'
const KEYS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
const MAX_HOPS = 6

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin')
    if (origin !== ORIGIN) return new Response('Forbidden', { status: 403 })
    if (request.method === 'OPTIONS') return reply(null, 204)
    if (request.method !== 'POST') return reply({ error: 'method' }, 405)
    if (!(await isSignedIn(request))) return reply({ error: 'sign-in' }, 401)
    const body = await request.json().catch(() => null)
    if (new URL(request.url).pathname === '/resolve') return resolve(body?.url)
    return reply({ error: 'not found' }, 404)
  },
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
  if (!url || !isMapsUrl(url)) return reply({ error: 'not a Google Maps link' }, 400)
  for (let hop = 0; hop < MAX_HOPS; hop++) {
    const response = await fetch(url.href, { redirect: 'manual' }).catch(() => null)
    const location = response?.status >= 300 && response.status < 400 && response.headers.get('Location')
    let next = location ? parse(location, url) : null
    // In Europe, Google first asks about cookies and carries the real address along.
    if (next && /^consent\.google\.[a-z.]+$/.test(next.hostname)) next = parse(next.searchParams.get('continue') ?? '')
    if (!next) break
    if (!isMapsUrl(next)) {
      // Past the short link, Google may ask for a robot check. The address before it is still good.
      if (url.hostname.endsWith('goo.gl')) return reply({ error: 'left Google Maps' }, 400)
      break
    }
    url = next
  }
  return reply({ url: url.href })
}

const decode = (part) => Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const decodeJson = (part) => JSON.parse(new TextDecoder().decode(decode(part)))

/** Checks a Firebase ID token's signature and claims. */
export async function isSignedIn(request, now = Date.now() / 1000) {
  try {
    const [head, claims, signature] = request.headers.get('Authorization').replace(/^Bearer /, '').split('.')
    const { alg, kid } = decodeJson(head)
    const { aud, iss, sub, exp, iat } = decodeJson(claims)
    const valid = alg === 'RS256' && aud === PROJECT && iss === `https://securetoken.google.com/${PROJECT}`
    if (!valid || !sub || !(exp > now) || !(iat <= now + 60)) return false
    const { keys } = await fetch(KEYS_URL, { cf: { cacheTtl: 3600, cacheEverything: true } }).then((r) => r.json())
    const jwk = keys.find((k) => k.kid === kid)
    const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
    const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify'])
    return await crypto.subtle.verify(algorithm, key, decode(signature), new TextEncoder().encode(`${head}.${claims}`))
  } catch {
    return false
  }
}
