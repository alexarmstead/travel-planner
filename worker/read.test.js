import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import worker, { publicUrl } from './index.js'

const PROJECT = 'travel-planner-fd874'
const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
const encode = (data) => Buffer.from(data).toString('base64url')
let pair, jwk, visited, sites

async function read(body, AI) {
  const now = Math.floor(Date.now() / 1000)
  const claims = { aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub: 'ada', iat: now, exp: now + 60 }
  const text = `${encode(JSON.stringify({ alg: 'RS256', kid: 'k1' }))}.${encode(JSON.stringify(claims))}`
  const signature = encode(await crypto.subtle.sign(rsa.name, pair.privateKey, new TextEncoder().encode(text)))
  const headers = { Origin: 'https://alexarmstead.github.io', Authorization: `Bearer ${text}.${signature}` }
  const response = await worker.fetch(new Request('https://w.test/read', { method: 'POST', headers, body: JSON.stringify(body) }), { AI })
  return [response.status, await response.json()]
}
const HOME = 'https://www.bistro.example/'
const html = (body, type = 'text/html; charset=utf-8') => () => new Response(body, { headers: { 'Content-Type': type } })
const moved = (to) => () => new Response(null, { status: 302, headers: { Location: to } })
const ld = (data) => `<script type="application/ld+json">${typeof data === 'string' ? data : JSON.stringify(data)}</script>`
async function page(body) {
  sites[HOME] = html(body)
  const [status, answer] = await read({ url: HOME })
  expect(status).toBe(200)
  return answer.page
}

beforeAll(async () => {
  pair = await crypto.subtle.generateKey(rsa, true, ['sign', 'verify'])
  jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' }
})
beforeEach(() => {
  visited = []
  sites = {}
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.stubGlobal('fetch', async (url) => {
    if (url.includes('service_accounts')) return Response.json({ keys: [jwk] })
    visited.push(url)
    if (!sites[url]) throw new Error('no such site')
    return sites[url]()
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('a web page', () => {
  it('says what it is from its structured data', async () => {
    const found = await page(`<title>Home | Bistro</title><meta property="og:site_name" content="Bistro Site">${ld({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebSite', name: 'Site' },
        { '@type': ['LocalBusiness', 'http://schema.org/Restaurant'], name: 'Caf&eacute; &amp; Bistro', description: '<p>Good\n food</p>',
          address: { '@type': 'PostalAddress', streetAddress: '1 Test St', addressLocality: 'Sometown', addressRegion: 'CA', postalCode: '95000', addressCountry: { name: 'US' } },
          geo: { latitude: '38.6', longitude: -122.8 }, telephone: '555-010-0000' },
      ],
    })}`)
    expect(found).toEqual({
      url: HOME, title: 'Café & Bistro', description: 'Good food', site: 'Bistro Site', kind: 'Restaurant',
      address: '1 Test St, Sometown, CA 95000, US', lat: 38.6, lng: -122.8, phone: '555-010-0000', date: '', time: '',
    })
  })

  it('reads an event with its venue and local start', async () => {
    const event = { '@type': 'MusicEvent', name: 'Test Concert', startDate: '2030-01-02T19:00:00-08:00', location: { '@type': 'Place', name: 'Test Hall', address: '2 Test St' } }
    expect(await page(ld([event]))).toMatchObject({ title: 'Test Concert', kind: 'Event', address: 'Test Hall, 2 Test St', date: '2030-01-02', time: '19:00' })
    expect(await page(ld({ ...event, startDate: '2030-01-03T03:00:00Z' }))).toMatchObject({ date: '', time: '' })
    expect(await page(ld({ ...event, startDate: '2030-01-02' }))).toMatchObject({ date: '2030-01-02', time: '' })
    expect(await page(ld({ ...event, startDate: '2030-02-30' }))).toMatchObject({ date: '', time: '' })
    expect(await page(ld([event, { ...event, startDate: '2030-01-05T19:00' }]))).toMatchObject({ title: 'Test Concert', date: '' })
  })

  it('takes the outermost thing, and none out of a list', async () => {
    const hotel = { '@type': 'Hotel', name: 'Test Inn', containsPlace: { '@type': 'Restaurant', name: 'Inside' } }
    expect(await page(ld({ '@type': 'WebPage', mainEntity: hotel }))).toMatchObject({ title: 'Test Inn', kind: 'Hotel' })
    const list = ['One', 'Two'].map((name) => ({ '@type': 'ListItem', item: { '@type': 'Restaurant', name } }))
    expect(await page(`<title>Best of town</title>${ld({ '@type': 'ItemList', itemListElement: list })}`)).toMatchObject({ title: 'Best of town', kind: '' })
  })

  it('falls back to meta tags and the title', async () => {
    const found = await page(`<TITLE>Plain &#8211; title</TITLE>
      <meta content='Say "hi" > all' name='description'><META NAME="geo.position" CONTENT="38.6;-122.8">`)
    expect(found).toMatchObject({ title: 'Plain – title', description: 'Say "hi" > all', site: 'bistro.example', kind: '', lat: 38.6, lng: -122.8 })
    expect(await page('<title>A</title><meta property="og:title" content="B"><meta property="og:description" content="C">')).toMatchObject({ title: 'B', description: 'C' })
  })

  it('mends or skips broken structured data, and caps long words', async () => {
    const loose = '{"@type":"Winery","name":"Test\nCellar","geo":{"latitude":0,"longitude":0},}'
    const found = await page(`${ld('{nope')}${ld(loose)}<title>${'t'.repeat(900)}</title><meta name="description" content="${'d'.repeat(900)}">`)
    expect(found).toMatchObject({ title: 'Test Cellar', kind: 'Winery' })
    expect(found.description).toHaveLength(400)
    expect(found).not.toHaveProperty('lat')
    expect((await page(`<title>${'t'.repeat(900)}</title>`)).title).toHaveLength(200)
  })

  it('only ever passes on plain strings', async () => {
    const odd = await page(`<title>T</title>${ld({ '@type': 'Place', name: 'P', description: { a: 1 }, telephone: ['x'], address: [{ streetAddress: { b: 2 } }], geo: 'here', location: [null] })}`)
    expect(odd).toMatchObject({ title: 'P', description: '', phone: '', address: '' })
    expect((await page('<title>&lt;img src=x onerror=1&gt;Hi&#0;&#99999999;</title>')).title).toBe('Hi&#99999999;')
  })

  it('is null when it cannot be read or says nothing', async () => {
    expect(await page('<p>nothing</p>')).toBe(null)
    const bad = [html('%PDF', 'application/pdf'), () => new Response('<title>Sorry</title>', { status: 403, headers: { 'Content-Type': 'text/html' } }), () => Promise.reject(new Error('down'))]
    for (const site of bad) {
      sites[HOME] = site
      expect(await read({ url: HOME })).toEqual([200, { page: null }])
    }
  })

  it('reads the start of an endless page, and quickly even when it is made to be slow', async () => {
    let sent = 0
    sites[HOME] = () => new Response(new ReadableStream({
      pull(control) {
        control.enqueue(new TextEncoder().encode(sent++ ? 'x'.repeat(50_000) : '<title>Endless</title>'))
      },
    }), { headers: { 'Content-Type': 'text/html' } })
    expect((await read({ url: HOME }))[1].page.title).toBe('Endless')
    expect(sent).toBeLessThan(20)
    const began = Date.now()
    for (const part of ['<meta ', '<script ', '<title', '<script type="application/ld+json">', '&', '<', '<meta a="']) await page(part.repeat(600_000 / part.length))
    expect(Date.now() - began).toBeLessThan(5000)
  })

  it('keeps an old page’s own letters', async () => {
    sites[HOME] = html(Buffer.from('<title>Café</title>', 'latin1'), 'text/html; charset=iso-8859-1')
    expect((await read({ url: HOME }))[1].page.title).toBe('Café')
  })

  it('follows a few redirects, checking each', async () => {
    sites['https://a.example/'] = moved('http://b.example/x')
    sites['https://b.example/x'] = moved('/y')
    sites['https://b.example/y'] = html('<title>There</title>')
    expect((await read({ url: 'http://a.example' }))[1].page).toMatchObject({ url: 'https://b.example/y', title: 'There' })
    visited = []
    for (const to of ['http://127.0.0.1/', 'https://localhost/', 'https://x.internal/', 'file:///etc/passwd', 'https://b.example:8443/']) {
      sites['https://a.example/'] = moved(to)
      expect((await read({ url: 'https://a.example/' }))[1]).toEqual({ page: null })
    }
    expect(visited.every((url) => url === 'https://a.example/')).toBe(true)
    visited = []
    sites['https://a.example/'] = moved('https://a.example/')
    expect((await read({ url: 'https://a.example/' }))[1]).toEqual({ page: null })
    expect(visited).toHaveLength(6)
  })

  it('never opens a private or odd address', async () => {
    const bad = ['ftp://a.example/', 'https://a:b@c.example/', 'https://a.example:444/', 'http://localhost/', 'https://localhost./', 'https://intranet/', 'https://10.0.0.1/',
      'https://2130706433/', 'https://0x7f.1/', 'https://[::1]/', 'https://printer.local/', 'https://db.internal/', 'javascript:alert(1)', 'nonsense', `https://a.example/${'x'.repeat(3000)}`]
    for (const url of bad) expect(publicUrl(url), url).toBe(null)
    expect(await read({ url: bad[3] })).toEqual([200, { page: null }])
    expect(visited).toEqual([])
    expect(['http://a.example', 'https://a.co.uk/x?y=1', 'https://münchen.example/'].every(publicUrl)).toBe(true)
  })
})

describe('pasted text', () => {
  const email = 'Test Air flight TA 123, Jan 2. Departs SFO 9:05 AM, arrives JFK 5:30 PM. Confirmation: AB-C123'
  const plan = { type: 'flight', title: 'Test Air to JFK', date: '2029-01-02', time: '9:05', endDate: '2029-01-02', endTime: '5:30 PM', confirmation: 'ABC123', flightNumber: 'TA123', from: 'SFO', to: 'JFK' }
  const saying = (answer) => ({ run: vi.fn(async () => ({ response: JSON.stringify(answer) })) })

  it('becomes tidy plans, with the year taken from the trip', async () => {
    const AI = saying({ plans: [plan] })
    const [status, { plans }] = await read({ text: email, days: ['2030-01-01', '2030-01-02', 'x'] }, AI)
    expect(status).toBe(200)
    expect(plans).toEqual([{ ...plan, place: '', address: '', date: '2030-01-02', time: '09:05', endDate: '2030-01-02', endTime: '17:30', notes: '' }])
    expect(JSON.parse(AI.run.mock.calls[0][1].messages[1].content)).toEqual({ tripDays: ['2030-01-01', '2030-01-02'], text: email })
  })

  it('takes the day of the trip over a year in the small print, and drops a day that year does not have', async () => {
    const days = ['2027-04-08', '2027-04-09']
    const dates = async (date, text) => (await read({ text, days }, saying({ plans: [{ ...plan, date, endDate: '' }] })))[1].plans[0].date
    expect(await dates('2026-04-09', 'April 9 at 7:30 PM. Copyright 2026')).toBe('2027-04-09')
    expect(await dates('2026-05-01', 'May 1, 2026')).toBe('2026-05-01')
    expect(await dates('2028-02-29', 'February 29')).toBe('')
  })

  it('checks every field, and drops numbers the text does not hold', async () => {
    const wild = { type: 'party', title: 'x'.repeat(500), place: 7, date: '2030-02-30', time: '25:00', endTime: 'late', confirmation: 'ZZZ999', flightNumber: 'QQ9', notes: { a: 1 }, extra: 1 }
    const { plans } = (await read({ text: email, days: [] }, saying({ plans: [wild, {}, null, ...Array(20).fill(plan)] })))[1]
    expect(plans).toHaveLength(6)
    expect(plans[0]).toEqual({ type: 'note', title: 'x'.repeat(120), place: '7', address: '', date: '', time: '', endDate: '', endTime: '', confirmation: '', flightNumber: '', from: '', to: '', notes: '' })
    expect(plans[1].date).toBe('2029-01-02')
    expect(await read({ text: 'Hello there' }, saying({ plans: [] }))).toEqual([200, { plans: [] }])
  })

  it('sends a limited amount, and says when it cannot answer', async () => {
    const AI = saying({ plans: [] })
    await read({ text: 'y'.repeat(20_000) }, AI)
    expect(JSON.parse(AI.run.mock.calls[0][1].messages[1].content).text).toHaveLength(8000)
    expect(await read({ text: email })).toEqual([503, { error: 'no assistant' }])
    expect(await read({ text: email }, { run: async () => ({ response: 'sorry' }) })).toEqual([502, { error: 'assistant failed' }])
    for (const body of [{}, { text: ' ' }, { url: 7 }, null]) expect((await read(body, AI))[0]).toBe(400)
  })
})
