import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import worker from './index.js'

const PROJECT = 'travel-planner-fd874'
const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
const encode = (data) => Buffer.from(data).toString('base64url')
const SCOPES = 'https://www.googleapis.com/auth/calendar.app.created https://www.googleapis.com/auth/calendar.events.readonly'
let pair, jwk, env, calls, calendar, tokenAnswer

function fakeD1() {
  const sqlite = new DatabaseSync(':memory:')
  const prepare = (sql, args = []) => ({
    bind: (...next) => prepare(sql, next),
    run: async () => sqlite.prepare(sql).run(...args),
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
  })
  return { prepare, batch: async (list) => { for (const s of list) await s.run() } }
}

async function app(path, body = {}, sub = 'ada') {
  const now = Math.floor(Date.now() / 1000)
  const claims = { aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub, iat: now, exp: now + 60 }
  const text = `${encode(JSON.stringify({ alg: 'RS256', kid: 'k1' }))}.${encode(JSON.stringify(claims))}`
  const signature = encode(await crypto.subtle.sign(rsa.name, pair.privateKey, new TextEncoder().encode(text)))
  const headers = { Origin: 'https://alexarmstead.github.io', Authorization: `Bearer ${text}.${signature}` }
  const response = await worker.fetch(new Request(`https://w.test${path}`, { method: 'POST', headers, body: JSON.stringify(body) }), env)
  return [response.status, await response.json()]
}
const comeBack = (query) => worker.fetch(new Request(`https://w.test/google/callback?${query}`), env)
async function connect(sub = 'ada') {
  const [, { url }] = await app('/google/start', {}, sub)
  return comeBack(`code=c1&state=${new URL(url).searchParams.get('state')}`)
}

beforeAll(async () => {
  pair = await crypto.subtle.generateKey(rsa, true, ['sign', 'verify'])
  jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' }
})
beforeEach(() => {
  env = { DB: fakeD1(), GOOGLE_CLIENT_ID: 'client', GOOGLE_CLIENT_SECRET: 'hush' }
  calls = []
  calendar = undefined
  tokenAnswer = { access_token: 'at', refresh_token: 'refresh-me', scope: SCOPES }
  vi.stubGlobal('fetch', async (url, options = {}) => {
    if (url.includes('service_accounts')) return Response.json({ keys: [jwk] })
    const { pathname } = new URL(url)
    const method = options.method ?? 'GET'
    const json = typeof options.body === 'string' ? JSON.parse(options.body) : undefined
    calls.push(`${method} ${pathname}`)
    if (pathname === '/token') return Response.json(tokenAnswer)
    if (pathname === '/revoke') return new Response('')
    if (pathname.endsWith('/calendars') && method === 'POST') return Response.json({ id: (calendar = { summary: json.summary, events: new Map() }) && 'cal@group' })
    if (pathname.includes('/primary/events')) {
      return Response.json({ items: [
        { summary: 'Dentist', start: { dateTime: '2030-01-02T10:00:00-08:00' }, end: { dateTime: '2030-01-02T11:00:00-08:00' } },
        { summary: 'Secret', visibility: 'private', start: { date: '2030-01-03' }, end: { date: '2030-01-04' } },
        { summary: 'Gone', status: 'cancelled', start: { date: '2030-01-03' }, end: { date: '2030-01-04' } },
      ] })
    }
    if (!calendar) return new Response('', { status: 404 })
    const id = pathname.split('/events/')[1]
    if (method === 'GET') return Response.json({ summary: calendar.summary, items: [...calendar.events.values()] })
    if (method === 'PATCH') calendar.summary = json.summary
    if (method === 'POST' || method === 'PUT') calendar.events.set(json.id, json)
    if (method === 'DELETE') calendar.events.set(id, { id, status: 'cancelled' })
    return Response.json({})
  })
})
afterEach(() => vi.unstubAllGlobals())

const trip = { tripId: 't1', name: 'Test trip', start: '2030-01-01', end: '2030-01-05' }
const dinner = { id: 'Item1', title: 'Dinner', start: '2030-01-02T19:00:00Z', end: '2030-01-02T21:00:00Z', location: 'Bistro', notes: '', tentative: true }
const stay = { id: 'Item2', title: 'Inn', allDay: true, start: '2030-01-01', end: '2030-01-04' }

it('connects only with a state it made and both permissions, and never stores the permission in the clear', async () => {
  expect((await app('/google/status'))[1]).toEqual({ connected: false })
  const [, { url }] = await app('/google/start')
  const asked = new URL(url).searchParams
  expect([asked.get('redirect_uri'), asked.get('access_type'), asked.get('scope')]).toEqual(['https://w.test/google/callback', 'offline', SCOPES])
  expect((await comeBack('code=c1&state=guess')).status).toBe(400)
  tokenAnswer = { ...tokenAnswer, scope: SCOPES.split(' ')[0] }
  expect((await comeBack(`code=c1&state=${asked.get('state')}`)).status).toBe(400)
  tokenAnswer = { ...tokenAnswer, scope: SCOPES }
  expect((await comeBack(`code=c1&state=${asked.get('state')}`)).status).toBe(400)
  expect((await connect()).status).toBe(200)
  expect((await app('/google/status'))[1]).toEqual({ connected: true })
  expect((await app('/google/status', {}, 'grace'))[1]).toEqual({ connected: false })
  const { results } = await env.DB.prepare('SELECT * FROM google').all()
  expect(JSON.stringify(results)).not.toContain('refresh-me')
})

it('makes the trip calendar match the plans, writing only what changed', async () => {
  await connect()
  const [status, first] = await app('/google/sync', { ...trip, events: [dinner, stay] })
  expect(status).toBe(200)
  expect(first.busy).toEqual([
    { title: 'Dentist', allDay: false, start: '2030-01-02T10:00:00-08:00', end: '2030-01-02T11:00:00-08:00' },
    { title: 'Busy', allDay: true, start: '2030-01-03', end: '2030-01-04' },
  ])
  const events = [...calendar.events.values()]
  expect(events.map((e) => [e.summary, e.status, e.start])).toEqual([['Dinner', 'tentative', { dateTime: '2030-01-02T19:00:00Z' }], ['Inn', 'confirmed', { date: '2030-01-01' }]])
  expect(events.every((e) => /^[0-9a-v]{5,}$/.test(e.id))).toBe(true)

  const writes = () => calls.filter((c) => /^(POST|PUT|PATCH|DELETE) \/calendar/.test(c)).length
  let before = writes()
  await app('/google/sync', { ...trip, events: [dinner, stay] })
  expect(writes()).toBe(before)
  await app('/google/sync', { ...trip, name: 'Renamed', events: [{ ...dinner, tentative: false }] })
  expect(writes()).toBe(before + 3)
  expect([calendar.summary, calendar.events.get(events[0].id).status, calendar.events.get(events[1].id).status]).toEqual(['Renamed', 'confirmed', 'cancelled'])
  before = writes()
  await app('/google/sync', { ...trip, name: 'Renamed', events: [dinner, stay] })
  expect(calls.slice(-3, -1).every((c) => c.startsWith('PUT'))).toBe(true)
})

it('spreads a big first sync over several calls, and starts over if the calendar was deleted', async () => {
  await connect()
  const many = Array.from({ length: 50 }, (_, i) => ({ ...stay, id: `Item${i}` }))
  expect((await app('/google/sync', { ...trip, events: many }))[1].more).toBe(true)
  expect((await app('/google/sync', { ...trip, events: many }))[1].more).toBe(false)
  expect(calendar.events.size).toBe(50)
  calendar = undefined
  await app('/google/sync', { ...trip, events: [stay] })
  expect(calendar.events.size).toBe(1)
})

it('forgets a permission that was taken back, and disconnects on request', async () => {
  await connect()
  tokenAnswer = { error: 'invalid_grant' }
  expect((await app('/google/sync', { ...trip, events: [] }))[0]).toBe(409)
  expect((await app('/google/status'))[1]).toEqual({ connected: false })
  tokenAnswer = { access_token: 'at', refresh_token: 'refresh-me', scope: SCOPES }
  await connect()
  expect((await app('/google/disconnect'))[1]).toEqual({ connected: false })
  expect(calls.at(-1)).toBe('POST /revoke')
  env = { DB: env.DB }
  expect((await app('/google/status'))[0]).toBe(503)
})
