import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import worker from './index.js'

const PROJECT = 'travel-planner-fd874'
const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
const encode = (data) => Buffer.from(data).toString('base64url')
let pair, jwk

async function suggest(body, run) {
  const now = Math.floor(Date.now() / 1000)
  const claims = { aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub: 'ada', iat: now, exp: now + 60 }
  const text = `${encode(JSON.stringify({ alg: 'RS256', kid: 'k1' }))}.${encode(JSON.stringify(claims))}`
  const signature = encode(await crypto.subtle.sign(rsa.name, pair.privateKey, new TextEncoder().encode(text)))
  const headers = { Origin: 'https://alexarmstead.github.io', Authorization: `Bearer ${text}.${signature}` }
  const response = await worker.fetch(new Request('https://w.test/suggest', { method: 'POST', headers, body: JSON.stringify(body) }), { AI: { run } })
  return [response.status, await response.json()]
}

beforeAll(async () => {
  pair = await crypto.subtle.generateKey(rsa, true, ['sign', 'verify'])
  jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' }
})
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.stubGlobal('fetch', async () => Response.json({ keys: [jwk] }))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const days = [{ date: '2030-01-01', weekday: 'Tuesday', base: 'Inn', plans: [] }]
const body = { days, places: [{ id: 'p1', name: 'Bistro', kind: 'Restaurant' }] }
const pick = { id: 'p1', date: '2030-01-01', time: '19:00', reason: 'Near the inn' }
const good = { picks: [pick], moves: [], note: 'Done.', ideas: [], remember: [] }
const json = JSON.stringify(good)
const question = [{ role: 'user', text: 'What is on Tuesday?' }]

describe('the models', () => {
  it('reads an answer in any of the shapes they use', async () => {
    const thinking = { type: 'reasoning', content: [{ type: 'reasoning_text', text: '{"picks": "no"}' }] }
    const shapes = [
      { response: json }, { response: good }, json, { choices: [{ message: { content: json, reasoning_content: 'hm {' } }] }, { output_text: json },
      { output: [thinking, { type: 'message', content: [{ type: 'output_text', text: `\`\`\`json\n${json}\n\`\`\`` }] }] },
      { response: { output: [{ type: 'message', content: [{ text: json }] }] } }, { response: null, choices: [{ message: { content: [{ text: json }] } }] },
    ]
    for (const shape of shapes) {
      const run = vi.fn(async () => shape)
      expect((await suggest(body, run))[1].picks).toEqual([pick])
      expect(run).toHaveBeenCalledTimes(1)
      expect(run.mock.calls[0][0]).toBe('@cf/openai/gpt-oss-120b')
    }
  })

  it('goes on to the next one after an error, a cut-off answer or the wrong thing', async () => {
    const answers = [() => Promise.reject(new Error('unknown model')), () => ({ choices: [{ message: { content: json.slice(0, 40) } }] }), () => ({ response: { sorry: 1 } }), () => { throw new Error('at once') }, () => undefined]
    for (const first of answers) {
      const run = vi.fn((model) => (model.includes('gpt-oss') ? first() : Promise.resolve({ response: good })))
      expect((await suggest(body, run))[1].picks).toEqual([pick])
      expect(run.mock.calls.map(([model, options]) => [model.includes('llama'), Boolean(options.response_format)])).toEqual([[false, false], [true, true]])
    }
  })

  it('gives up on slow ones before the app does', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    let began, done
    const run = vi.fn(() => ((began ??= Date.now()), new Promise(() => undefined)))
    const answer = suggest(body, run).then((a) => ((done = Date.now() - began), a))
    // The sign-in check comes first and takes real time, so the clock only moves once a model is asked.
    while (!began) await new Promise((resolve) => setImmediate(resolve))
    for (let i = 0; i < 60 && done === undefined; i++) {
      await new Promise((resolve) => setImmediate(resolve))
      await vi.advanceTimersByTimeAsync(1000)
    }
    expect((await answer)[0]).toBe(502)
    expect(run).toHaveBeenCalledTimes(3)
    expect(done).toBeLessThan(41_000)
  })
})

describe('what it is told', () => {
  const told = (run) => JSON.parse(run.mock.calls[0][1].messages[1].content)

  it('adds what a newer app knows, trimmed, and nothing for an older one', async () => {
    const run = vi.fn(async () => ({ response: good }))
    await suggest(body, run)
    expect(told(run)).toEqual({ days, places: [{ id: 'p1', name: 'Bistro', kind: 'Restaurant', minutes: 60 }], planned: [], notes: [] })
    run.mockClear()
    await suggest({
      trip: { name: 'Test trip', travelers: ['Ada', '', { x: 1 }, 'Grace'], notes: 'n'.repeat(5000) },
      days: [{ ...days[0], plans: [{ time: '10:00', title: 'Museum', minutes: 90, kind: 'Activity', status: 'locked', reserved: true, near: 'Bistro' }, { time: '', title: 'Walk', status: 'odd', reserved: 'yes', near: [{ name: 'Inn', km: 2 }] }] }],
      places: [{ ...body.places[0], address: '1 Test St', notes: 'For the birthday', about: 'a'.repeat(900) }],
      gaps: ['Tuesday 14:00-17:00', { date: '2030-01-01', from: '14:00', deep: { a: 1 } }, 7, null, {}],
      checks: ['c'.repeat(900), ''],
    }, run)
    const seen = told(run)
    expect(seen.trip).toEqual({ name: 'Test trip', travelers: ['Ada', 'Grace'], notes: 'n'.repeat(1000) })
    expect(seen.days[0].plans).toEqual([
      { time: '10:00', title: 'Museum', minutes: 90, kind: 'Activity', status: 'locked', reserved: true, near: 'Bistro' },
      { time: '', title: 'Walk', near: [{ name: 'Inn', km: '2' }] },
    ])
    expect(seen.places[0]).toMatchObject({ address: '1 Test St', notes: 'For the birthday', about: 'a'.repeat(200) })
    expect(seen.gaps).toEqual(['Tuesday 14:00-17:00', { date: '2030-01-01', from: '14:00' }, '7'])
    expect(seen.checks).toEqual(['c'.repeat(200)])
    expect(seen).not.toHaveProperty('wantIdeas')
  })

  it('takes a question or a wish for ideas with no places, but not nothing at all', async () => {
    const run = vi.fn(async () => ({ response: { note: 'Nothing **yet**.' } }))
    expect(await suggest({ days, chat: question }, run)).toEqual([200, { picks: [], moves: [], note: 'Nothing yet.', remember: [], ideas: [] }])
    expect((await suggest({ days, ideas: true }, run))[0]).toBe(200)
    expect((await suggest({ days }, run))[0]).toBe(400)
    expect((await suggest({ days, chat: [] }, run))[0]).toBe(400)
    expect((await suggest({ chat: question }, run))[0]).toBe(400)
  })
})

it('passes on tidy ideas only when something new was asked for', async () => {
  const ideas = [
    { query: ' Long Table, Sometown ', kind: 'restaurant', date: '2030-01-01', time: '7:00 PM', reason: 'r'.repeat(300), extra: 1 },
    { query: 'Hill Walk, Sometown', kind: 'odd', date: '2031-01-01', time: 'noon' },
    { kind: 'Winery' }, 'nonsense', null, { query: 'Sixth, Sometown' },
  ]
  const run = async () => ({ response: { ...good, ideas } })
  const tidy = [
    { query: 'Long Table, Sometown', kind: 'Restaurant', date: '2030-01-01', time: '19:00', reason: 'r'.repeat(140) },
    { query: 'Hill Walk, Sometown', kind: '', date: '', time: '', reason: '' },
  ]
  expect((await suggest({ ...body, chat: question }, run))[1].ideas).toEqual(tidy)
  expect((await suggest({ ...body, ideas: true }, run))[1].ideas).toEqual(tidy)
  expect((await suggest(body, run))[1].ideas).toEqual([])
})
