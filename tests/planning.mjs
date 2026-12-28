// Places, plans, calendar and map, on a phone and a computer that share one trip.
import assert from 'node:assert/strict'

export const WORKER_URL = 'https://worker.test'

const feature = (name, lat, lng, osm_key, osm_value, city = 'Testville') => ({
  geometry: { coordinates: [lng, lat] },
  properties: { name, city, osm_key, osm_value },
})
const HOME = feature('Testville', 48.86, 2.34, 'place', 'city')
const results = {
  testville: [HOME],
  'corner cafe': [feature('Corner Cafe', 10, 10, 'amenity', 'cafe', 'Elsewhere')],
  'city museum': [feature('City Museum', 48.86, 2.34, 'tourism', 'museum')],
  '5 test st, testville': [
    { geometry: { coordinates: [2.35, 48.87] }, properties: { housenumber: '5', street: 'Test St', city: 'Testville', osm_key: 'building' } },
  ],
  'copper kettle': [feature('Copper Kettle', 48.861, 2.341, 'amenity', 'restaurant')],
  'los angeles': [feature('Los Angeles Airport', 33.94, -118.41, 'aeroway', 'aerodrome')],
  'new york': [feature('New York Airport', 40.64, -73.78, 'aeroway', 'aerodrome')],
}
const links = {
  'https://maps.app.goo.gl/late': 'https://www.google.com/maps/place/Late+Bar/@1,1,9z/data=!3d48.85!4d2.32',
  'https://maps.app.goo.gl/pinned': 'https://www.google.com/maps/place/Hill+Cafe/@1,1,9z/data=!8m2!3d48.89!4d2.36',
  'https://maps.app.goo.gl/business': 'https://maps.google.com/?q=Corner+Bakery,+5+Test+St,+Testville,+TS+12345&ftid=0x1:0x2',
}

const ROUTES = { drive: { minutes: 25, km: 14 }, walk: { minutes: 140, km: 11 } }

/** Searches turned away for "busy" shared places before the search answers again. */
let turnedAway = 0

/** The remembered preferences each browser last sent to the assistant. */
export const lastNotes = new Map()

/** The plans each browser last sent to Google Calendar. */
export const synced = new Map()

/** Browsers whose Worker already reads web pages and texts. */
const readers = new Set()
/** Browsers whose Worker is new enough to describe a place. */
const newer = new Set()
const ABOUT = {
  googleId: 'TestPlaceId02', mapsUrl: 'https://maps.google.com/?cid=2', kind: 'Bakery', rating: 4.4, ratings: 321, price: '$',
  summary: 'Invented words about warm bread.', traits: ['Outdoor seating'], phone: '+1 555 0100', website: 'https://example.com/',
  reviews: { text: 'Invented reviews like the rye.', disclosure: 'Summarized with Gemini', flagUrl: 'https://example.com/flag', url: 'https://example.com/reviews' },
  photos: [{ name: 'photo-one', width: 4, height: 3, by: [{ name: 'Test Author', url: 'https://example.com/author' }], mapsUrl: 'https://example.com/photo' }],
  periods: [{ open: { day: 5, hour: 18, minute: 0 }, close: { day: 5, hour: 21, minute: 0 } }], text: ['Friday: 6:00 – 9:00 PM'], closedForGood: false,
}
const PHOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3"/>')}`

/** What each person has shared from Google Maps and not yet collected, by browser. */
const inboxes = new Map()

/** The bar with the place being put on the calendar. */
export const carrying = (page, name) => page.getByRole('region', { name: `Adding ${name}` })
/** Drags the place in the bar onto a day, or `y` pixels down the part of a day's clock that shows. */
export async function carry(page, name, target, y = 60) {
  const from = await carrying(page, name).getByRole('button', { name: /^Drag / }).boundingBox()
  const box = await page.locator(target).evaluate((el) => {
    const [a, b] = [el.getBoundingClientRect(), (el.closest('.overflow-y-auto') ?? el).getBoundingClientRect()]
    return { x: a.x, y: Math.max(a.y, b.y), width: a.width, height: Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) }
  })
  await page.mouse.move(from.x + 20, from.y + 20)
  await page.mouse.down()
  await page.mouse.move(from.x + 30, from.y + 5, { steps: 3 })
  await page.mouse.move(box.x + box.width / 2, box.y + Math.min(y, box.height / 2), { steps: 5 })
  await page.mouse.up()
}

/** Stands in for the map tiles, place search and the Worker, so tests never depend on them. */
export async function stubServices(context) {
  const style = { version: 8, sources: {}, layers: [{ id: 'land', type: 'background', paint: { 'background-color': '#dde6e8' } }] }
  await context.route('https://tiles.openfreemap.org/**', (route) => route.fulfill({ json: style }))
  await context.route('https://photon.komoot.io/**', (route) => {
    const params = new URL(route.request().url()).searchParams
    const query = params.get('q').toLowerCase()
    if (query.includes('busy test st')) {
      if (turnedAway++ < 2) return route.fulfill({ status: 429, json: {} })
      return route.fulfill({ json: { features: [feature('Busy Test St', 48.852, 2.333, 'highway', 'residential')] } })
    }
    if (query === 'corner cafe' && params.get('bbox')?.startsWith('1.')) {
      return route.fulfill({ json: { features: [feature('Corner Cafe', 48.85, 2.33, 'amenity', 'cafe')] } })
    }
    return route.fulfill({ json: { features: results[query] ?? [] } })
  })
  await context.route('https://en.wikipedia.org/**', (route) => route.fulfill({ json: {} }))
  await context.route(`${WORKER_URL}/**`, (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/key') return route.fulfill({ json: { key: 'test-key' } })
    if (pathname === '/inbox') {
      const { done } = route.request().postDataJSON()
      const inbox = inboxes.get(context) ?? []
      inboxes.set(context, inbox.filter((i) => !done.includes(i.id)))
      return route.fulfill({ json: { items: inboxes.get(context) } })
    }
    if (pathname === '/google/status') return route.fulfill({ json: { connected: true } })
    if (pathname === '/google/sync') {
      const { events } = route.request().postDataJSON()
      synced.set(context, events)
      return route.fulfill({ json: { more: false, busy: [{ title: 'Dentist', allDay: false, start: '2030-04-12T17:00:00Z', end: '2030-04-12T18:00:00Z' }] } })
    }
    if (pathname === '/hours') {
      // Open on Fridays from 6 PM only, so a 7 PM visit fits and a 9:30 PM one does not.
      const periods = [{ open: { day: 5, hour: 18, minute: 0 }, close: { day: 5, hour: 21, minute: 0 } }]
      const places = route.request().postDataJSON().places.map((p) => ({ key: p.key, googleId: 'TestPlaceId01', periods, text: ['Friday: 6:00 – 9:00 PM'], closedForGood: false }))
      return route.fulfill({ json: { places } })
    }
    if (pathname === '/suggest') {
      const { days, places, planned, chat, current, notes } = route.request().postDataJSON()
      lastNotes.set(context, notes)
      if (chat?.at(-1)?.text.includes('earlier')) {
        const moves = planned.filter((p) => p.name === 'River Walk').map((p) => ({ id: p.id, date: p.date, time: '18:00', reason: 'Earlier, as asked' }))
        return route.fulfill({ json: { note: '', remember: [], picks: [], moves: [...moves, { id: moves[0]?.id, date: days[0].date, time: '03:00', reason: 'Shut then' }] } })
      }
      if (chat?.length) {
        const moved = current.map((p) => ({ ...p, time: '19:30', reason: 'Later, as asked' }))
        return route.fulfill({ json: { note: `Moved it later, after “${chat.at(-1).text}”.`, remember: ['Prefers later evenings'], picks: [...moved, ...moved.slice(0, 1).map((p) => ({ ...p, time: '23:00', reason: 'Too late' }))] } })
      }
      const late = places.filter((p) => p.name !== 'River Walk').slice(0, 1).map((p) => ({ id: p.id, date: days[0].date, time: '21:30', reason: 'After closing' }))
      const picks = [...late, ...places.filter((p) => p.name === 'River Walk').map((p) => ({ id: p.id, date: days[0].date, time: '19:00', reason: 'Close to that day’s plans' }))]
      return route.fulfill({ json: { note: 'One place fits your first evening.', picks: [...picks, { id: 'p99', date: 'never', time: '', reason: '' }] } })
    }
    if (pathname === '/read' && readers.has(context)) {
      const { url } = route.request().postDataJSON()
      const plan = { type: 'food', title: 'Dinner', place: 'Copper Kettle', address: '', date: '2030-04-03', time: '19:30', endDate: '', endTime: '', confirmation: 'ABC123', flightNumber: '', from: '', to: '', notes: 'For 2' }
      const page = { url, title: 'Spring dinner', description: '', site: '', kind: 'Restaurant', address: '', lat: 48.862, lng: 2.342, phone: '', date: '2030-04-04', time: '18:30' }
      return route.fulfill({ json: url ? { page } : { plans: [plan, { ...plan, type: 'activity', title: 'Garden tour', place: '', time: '10:00', confirmation: '' }] } })
    }
    if (newer.has(context) && pathname === '/place') return route.fulfill({ json: { place: ABOUT } })
    if (newer.has(context) && pathname === '/photos') return route.fulfill({ json: { photos: [{ name: 'photo-one', url: PHOTO }] } })
    // The Worker as first deployed does not know these.
    if (['/place', '/photos', '/read'].includes(pathname)) return route.fulfill({ status: 404, json: { error: 'not found' } })
    if (pathname === '/route') {
      const { mode } = route.request().postDataJSON()
      return route.fulfill({ json: { ...ROUTES[mode], geometry: '_p~iF~ps|U_ulLnnqC' } })
    }
    const url = links[route.request().postDataJSON()?.url?.split('?')[0]]
    return route.fulfill(url ? { json: { url } } : { status: 400, json: {} })
  })
}

export async function checkPlanning({ iphone, computer, step, noSidewaysScroll }) {
  // On a phone the search box is on the map, which is a screen of its own.
  const search = async (page, text) => {
    const box = page.getByLabel('Search places')
    if (!(await box.isVisible())) await page.getByRole('button', { name: 'Map', exact: true }).click()
    await box.fill(text)
  }
  const onDay = (page, day, text) => page.locator(`[data-day="${day}"]`).getByText(text)
  const sheet = (page) => page.getByRole('dialog')
  const row = (page, name) => page.getByRole('listitem').getByRole('button', { name })
  // A phone's map is a screen of its own, without the tabs or the trip's heading.
  const leaveMap = async (page) => {
    const back = page.getByRole('button', { name: 'Back to the plan' })
    if (await back.isVisible()) await back.click()
  }
  const tab = async (page, name) => {
    await leaveMap(page)
    await page.getByRole('button', { name, exact: true }).click()
  }

  const rename = async (name) => {
    await leaveMap(iphone)
    await iphone.getByRole('button', { name: 'Details' }).click()
    await sheet(iphone).getByLabel('Name').fill(name)
    await sheet(iphone).getByRole('button', { name: 'Done' }).click()
    await computer.getByRole('heading', { level: 1, name, exact: true }).waitFor()
  }
  const name = await iphone.getByRole('heading', { level: 1 }).innerText()
  const located = iphone.waitForResponse(/q=Testville/)
  await rename('Testville 2030')
  await located
  await search(iphone, 'Corner Cafe')
  const found = iphone.getByRole('list', { name: 'Results' }).getByRole('listitem')
  await found.nth(1).waitFor()
  assert.match(await found.first().innerText(), /Testville/)
  assert.match(await found.nth(1).innerText(), /Elsewhere/)
  for (const letter of ['A', 'B']) await iphone.getByRole('button', { name: `Result ${letter}. Corner Cafe` }).waitFor()
  await iphone.keyboard.press('Enter')
  await iphone.getByRole('button', { name: 'Result A. Corner Cafe' }).click()
  await found.and(iphone.locator('[data-selected]')).getByText('Testville').waitFor()
  assert.match(await found.first().getByRole('link', { name: 'Google Maps' }).getAttribute('href'), /google\.com\/maps\/search.*Corner\+Cafe/)
  await noSidewaysScroll(iphone)
  await iphone.getByRole('button', { name: 'Clear search' }).click()
  await iphone.getByRole('button', { name: /^Result/ }).first().waitFor({ state: 'detached' })
  await rename(name)
  step('search puts matches near the town in the trip’s name first, and on the map')

  await search(iphone, 'City Museum')
  await iphone.getByRole('button', { name: 'Add to day' }).click()
  await noSidewaysScroll(iphone)
  await carry(iphone, 'City Museum', '[data-drop-day="2030-03-30"]')
  await carrying(iphone, 'City Museum').getByRole('button', { name: 'Done' }).click()
  await onDay(iphone, '2030-03-30', 'City Museum').waitFor()
  await computer.locator('.plan').getByRole('button', { name: 'City Museum', exact: true }).waitFor()
  for (const page of [iphone, computer]) await page.getByRole('button', { name: '1. City Museum' }).waitFor()
  step('a searched place added to a day shows in both calendars and on both maps')

  await iphone.getByLabel('Locked in, City Museum').click()
  await computer.locator('.plan[data-status=locked]', { hasText: 'City Museum' }).waitFor()
  const show = async (which) => {
    await computer.getByRole('button', { name: 'Details' }).click()
    await sheet(computer).getByLabel('Show').selectOption(which)
    await sheet(computer).getByRole('button', { name: 'Done' }).click()
  }
  await show('tentative')
  await computer.getByText('Tentative only').waitFor()
  await computer.getByRole('button', { name: '1. City Museum' }).waitFor({ state: 'detached' })
  assert.equal(await computer.locator('.plan').count(), 0)
  await show('all')
  step('one tap locks a plan in, and the filter covers calendar and map')

  await search(iphone, 'https://maps.app.goo.gl/pinned')
  await iphone.getByRole('button', { name: 'Save', exact: true }).click()
  await row(iphone, 'Hill Cafe').waitFor()
  await tab(computer, 'Places')
  await row(computer, 'Hill Cafe').click()
  await sheet(computer).getByRole('button', { name: 'Done' }).click()
  await search(iphone, 'https://maps.app.goo.gl/business?g_st=ic')
  await iphone.getByText('5 Test St, Testville, TS 12345').waitFor()
  await iphone.getByRole('button', { name: 'Save', exact: true }).click()
  await row(computer, 'Corner Bakery').waitFor()
  step('short Google Maps links become saved places, with or without coordinates')

  inboxes.set(iphone.context(), [
    { id: 'shared1', link: 'https://maps.app.goo.gl/s1', url: 'https://www.google.com/maps/place/River+Walk/@1,1,9z/data=!3d48.87!4d2.31' },
    { id: 'shared2', link: 'https://maps.app.goo.gl/s2', url: 'https://maps.google.com/?q=Nowhere+Known' },
  ])
  await iphone.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await row(computer, 'River Walk').waitFor()
  const arrival = (page, name) => page.getByRole('region', { name: `Just shared: ${name}` })
  await leaveMap(iphone)
  await arrival(iphone, 'River Walk').waitFor()
  await noSidewaysScroll(iphone)
  await arrival(iphone, 'River Walk').getByRole('button', { name: 'Not now' }).click()
  await arrival(iphone, 'River Walk').waitFor({ state: 'detached' })
  await tab(iphone, 'Places')
  await iphone.getByText('Nowhere Known').waitFor()
  assert.deepEqual(inboxes.get(iphone.context()).map((i) => i.id), ['shared2'])
  const waiting = iphone.getByRole('listitem').filter({ hasText: 'Nowhere Known' })
  await waiting.getByRole('button', { name: 'Add to day' }).click()
  await sheet(iphone).getByRole('button', { name: /^Add “Nowhere Known” without a place/ }).waitFor()
  await sheet(iphone).getByRole('button', { name: 'Cancel' }).click()
  await waiting.getByRole('button', { name: 'Add to day' }).click()
  await sheet(iphone).getByRole('group', { name: 'Day' }).getByRole('button', { name: 'Wed, Apr 10' }).click()
  await sheet(iphone).getByRole('button', { name: 'Add “Nowhere Known” without a place, Wed, Apr 10' }).click()
  await onDay(iphone, '2030-04-10', 'Nowhere Known').waitFor()
  await tab(iphone, 'Places')
  await waiting.waitFor({ state: 'detached' })
  step('a place shared from Google Maps saves itself, and an unclear one waits until it is added to a day')

  inboxes.set(iphone.context(), [
    { id: 'shared3', link: 'https://maps.app.goo.gl/s3', url: 'https://maps.google.com/?q=Busy+Diner,+9+Busy+Test+St,+Testville' },
    { id: 'shared4', link: 'https://maps.app.goo.gl/late', url: 'https://maps.app.goo.gl/late?g_st=x' },
  ])
  await iphone.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  for (const name of ['Late Bar', 'Busy Diner']) await row(computer, name).waitFor()
  for (const end = Date.now() + 5_000; inboxes.get(iphone.context()).length && Date.now() < end; ) await iphone.waitForTimeout(50)
  assert.deepEqual(inboxes.get(iphone.context()), [])
  await arrival(iphone, 'Busy Diner').getByRole('button', { name: 'Not now' }).click()
  await arrival(iphone, 'Late Bar').getByRole('button', { name: 'Add to calendar' }).click()
  await carry(iphone, 'Late Bar', '[data-slots="2030-03-29"]')
  await iphone.locator('.plan', { hasText: 'Late Bar' }).waitFor()
  await carrying(iphone, 'Late Bar').getByRole('button', { name: 'Undo' }).click()
  await iphone.locator('.plan', { hasText: 'Late Bar' }).waitFor({ state: 'detached' })
  await carry(iphone, 'Late Bar', '[data-slots="2030-03-29"]')
  await carrying(iphone, 'Late Bar').getByRole('button', { name: 'Done' }).click()
  await iphone.locator('.plan', { hasText: 'Late Bar' }).getByRole('button').first().click()
  await sheet(iphone).getByRole('button', { name: 'Remove', exact: true }).click()
  await arrival(iphone, 'Late Bar').waitFor({ state: 'detached' })
  step('shared places survive a search that is too busy and a link that was not opened')

  await search(computer, 'https://maps.app.goo.gl/unknown')
  await computer.getByRole('button', { name: 'Place a pin on the map' }).click()
  await computer.getByTestId('map').click({ position: { x: 90, y: 300 } })
  await sheet(computer).getByLabel('Name').fill('Quiet cove')
  await sheet(computer).getByRole('button', { name: 'Save' }).click()
  await computer.getByTestId('map').click({ position: { x: 140, y: 420 }, button: 'right' })
  await sheet(computer).getByRole('button', { name: 'Cancel' }).click()
  await tab(iphone, 'Places')
  await row(iphone, 'Quiet cove').waitFor()
  step('an unreadable link falls back to a hand-placed pin; a right-click offers one too')

  await tab(iphone, 'Plan')
  await tab(computer, 'Plan')
  const block = computer.locator('.plan').getByRole('button', { name: 'City Museum', exact: true })
  const [from, slots] = [await block.boundingBox(), await computer.locator('[data-slots="2030-03-31"]').boundingBox()]
  await computer.mouse.move(from.x + 10, from.y + 10)
  await computer.mouse.down()
  await computer.mouse.move(from.x + 30, from.y + 60, { steps: 4 })
  await computer.mouse.move(slots.x + 10, computer.viewportSize().height - 100, { steps: 4 })
  await computer.mouse.up()
  await onDay(iphone, '2030-03-31', 'City Museum').waitFor()
  await iphone.locator('[data-day="2030-03-31"]').getByText(/^Until \d+:\d\d [AP]M$/).waitFor()
  assert.equal(await sheet(computer).count(), 0)
  step('dragging a plan on the computer changes its day and time on the phone')

  await onDay(iphone, '2030-03-31', 'City Museum').click()
  await computer.locator('.plan').getByRole('button', { name: 'City Museum', exact: true }).click()
  for (const page of [iphone, computer]) await sheet(page).getByText('More details').click()
  await Promise.all([
    sheet(iphone).getByLabel('Company').fill('Phone edit'),
    sheet(computer).getByLabel('Confirmation').fill('Computer edit'),
  ])
  for (const page of [iphone, computer]) {
    await page.waitForFunction(() => {
      const values = [...document.querySelectorAll('dialog input')].map((i) => i.value)
      return values.includes('Phone edit') && values.includes('Computer edit')
    })
  }
  await sheet(iphone).getByLabel('Start', { exact: true }).fill('2030-03-30')
  await sheet(iphone).getByRole('button', { name: 'Done' }).click()
  await sheet(computer).getByRole('button', { name: 'Done' }).click()
  await onDay(iphone, '2030-03-30', 'City Museum').waitFor()
  step('simultaneous edits to different fields of one plan are both kept')

  await iphone.getByRole('group', { name: 'Days' }).getByRole('button', { name: 'Fri, Mar 29' }).click()
  await iphone.getByRole('button', { name: 'Add to the plan' }).click()
  await sheet(iphone).getByRole('button', { name: 'Flight' }).click()
  await sheet(iphone).getByLabel('Flight number').fill('XX 1')
  for (const [label, text] of [['From', 'Los Angeles'], ['To', 'New York']]) {
    await sheet(iphone).getByLabel(label, { exact: true }).fill(text)
    await sheet(iphone).getByRole('list', { name: `${label} results` }).getByRole('button').first().click()
  }
  await sheet(iphone).getByLabel('Departure time', { exact: true }).fill('09:00')
  await sheet(iphone).getByLabel('Arrival time', { exact: true }).fill('17:15')
  await sheet(iphone).getByText('5h 15m').waitFor()
  await sheet(iphone).getByRole('button', { name: 'Add', exact: true }).click()
  await onDay(iphone, '2030-03-29', /Until 5:15 PM · 5h 15m/).waitFor()
  await iphone.getByRole('group', { name: 'Days' }).getByRole('button', { name: 'All' }).click()
  await computer.getByRole('button', { name: '1. Los Angeles Airport' }).waitFor()
  step('flight length comes from the time zones of both airports')

  await computer.getByRole('group', { name: 'Days' }).getByRole('button', { name: 'Sat, Mar 30' }).click()
  await computer.getByRole('button', { name: '1. City Museum' }).click()
  await computer.locator('.plan[data-selected]', { hasText: 'City Museum' }).waitFor()
  assert.equal(await computer.getByRole('button', { name: /Los Angeles Airport/ }).count(), 0)
  await computer.keyboard.press('ArrowLeft')
  await computer.getByRole('button', { name: '2. New York Airport' }).waitFor()
  await computer.keyboard.press('n')
  await sheet(computer).getByRole('button', { name: 'Cancel' }).click()
  step('a picked day filters the map, a pin highlights its plan, and keys work')

  for (const [width, height] of [[382, 580], [594, 368], [669, 867], [951, 585], [385, 571], [1280, 720]]) {
    await computer.setViewportSize({ width, height })
    await noSidewaysScroll(computer)
    for (const view of ['day', '3day', '7day', 'week', 'trip', 'agenda']) {
      await computer.getByLabel('View').selectOption(view)
      await computer.locator('.plan', { hasText: 'XX 1' }).first().waitFor()
      await noSidewaysScroll(computer)
    }
  }
  step('every calendar view fits every iPhone Duo size')

  const quick = (page) => sheet(page).getByLabel('Link, booking or a few words')
  const undo = async (page, name) => {
    await page.getByRole('button', { name: 'Undo' }).click()
    await page.locator('.plan', { hasText: name }).waitFor({ state: 'detached' })
  }
  const openBox = (page) => page.getByRole('button', { name: 'Add to the plan' }).click()
  await computer.getByRole('group', { name: 'Days' }).getByRole('button', { name: 'All' }).click()
  await openBox(computer)
  await quick(computer).fill('dinner at Copper Kettle Apr 2 at 7:30 PM')
  await sheet(computer).getByRole('button', { name: 'Add Copper Kettle, Tue, Apr 2, 7:30 PM' }).waitFor()
  await quick(computer).press('Enter')
  await onDay(iphone, '2030-04-02', 'Copper Kettle').first().waitFor()
  await undo(computer, 'Copper Kettle')
  await openBox(computer)
  // This Worker cannot read pages yet, so the name comes from the address.
  await quick(computer).fill('https://www.opentable.com/r/copper-kettle')
  await sheet(computer).getByRole('button', { name: 'Add to calendar' }).click()
  await carry(computer, 'Copper Kettle', '[data-slots="2030-04-01"]')
  await carrying(computer, 'Copper Kettle').getByText(/^Mon, Apr 1, .* to /).waitFor()
  await carrying(computer, 'Copper Kettle').getByRole('button', { name: 'Undo' }).click()
  await computer.locator('.plan', { hasText: 'Copper Kettle' }).waitFor({ state: 'detached' })
  await carrying(computer, 'Copper Kettle').getByRole('button', { name: 'Cancel' }).click()
  step('a few words become a plan in one tap, and a web link one to carry onto the calendar, also with the older Worker')

  readers.add(iphone.context())
  await openBox(iphone)
  await quick(iphone).fill('https://copper-kettle.test/spring')
  await sheet(iphone).getByRole('button', { name: 'Add to Thu, Apr 4, 6:30 PM' }).click()
  await onDay(iphone, '2030-04-04', 'Spring dinner').first().waitFor()
  await undo(iphone, 'Spring dinner')
  await openBox(iphone)
  await quick(iphone).fill('Hello Ada,\nyour table is booked.\nCopper Kettle\nWe look forward to seeing you.')
  await sheet(iphone).getByText('Confirmation ABC123').waitFor()
  await noSidewaysScroll(iphone)
  await sheet(iphone).getByRole('button', { name: 'Add 2 to plan' }).click()
  for (const name of ['Copper Kettle', 'Garden tour']) await onDay(computer, '2030-04-03', name).first().waitFor()
  await undo(iphone, 'Garden tour')
  await computer.locator('.plan', { hasText: 'Copper Kettle' }).waitFor({ state: 'detached' })
  step('with the newer Worker, a page gives its day and time, and a pasted booking becomes plans; Undo takes them all back')

  await computer.locator('.plan', { hasText: 'XX 1' }).getByRole('button').first().click()
  await sheet(computer).getByRole('button', { name: 'Remove', exact: true }).click()
  await computer.getByRole('button', { name: 'Undo' }).click()
  await computer.locator('.plan', { hasText: 'XX 1' }).waitFor()
  step('a removed plan can be brought back')

  newer.add(computer.context())
  await computer.reload()
  await tab(computer, 'Places')
  await row(computer, 'Corner Bakery').click()
  for (const text of ['Invented words about warm bread.', 'Invented reviews like the rye.', 'Summarized with Gemini', 'Test Author']) await sheet(computer).getByText(text).waitFor()
  await sheet(computer).getByText('Google Maps', { exact: true }).first().waitFor()
  const mapShows = () => computer.getByTestId('map').evaluate((map) => getComputedStyle(map).visibility)
  assert.equal(await mapShows(), 'hidden', 'no other map beside Google content')
  await sheet(computer).getByRole('button', { name: 'Done' }).click()
  await sheet(computer).waitFor({ state: 'detached' })
  assert.equal(await mapShows(), 'visible')
  newer.delete(computer.context())
  // A place is archived from its row, leaves the list on both devices, and comes back with Restore.
  const bakery = (page) => page.getByRole('listitem').filter({ hasText: 'Corner Bakery' })
  // Swiped left: a short pull slides back, a long one archives.
  const swipe = async (far) => {
    const at = await bakery(computer).boundingBox()
    await computer.mouse.move(at.x + at.width - 30, at.y + at.height / 2)
    await computer.mouse.down()
    await computer.mouse.move(at.x + at.width - 30 - far, at.y + at.height / 2 + 2, { steps: 8 })
    await computer.mouse.up()
  }
  await swipe(50)
  await bakery(computer).waitFor()
  assert.equal(await sheet(computer).count(), 0, 'a swipe does not open the place')
  await swipe(160)
  await computer.getByText('Corner Bakery archived').waitFor()
  await bakery(computer).waitFor({ state: 'detached' })
  await computer.getByText('Archived (1)').click()
  await bakery(computer).getByRole('button', { name: 'Restore' }).click()
  await bakery(computer).getByRole('button', { name: 'Corner Bakery' }).waitFor()
  step('a place is swiped left to archive it, and restored')
  const stored = async () => {
    const answer = await fetch('http://127.0.0.1:8080/v1/projects/demo-trips/databases/(default)/documents:runQuery', {
      method: 'POST',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'places', allDescendants: true }] } }),
    })
    return answer.text()
  }
  for (const end = Date.now() + 10_000; !(await stored()).includes('TestPlaceId02') && Date.now() < end; ) await computer.waitForTimeout(100)
  const kept = (await stored()) + (await computer.evaluate(() => JSON.stringify(localStorage)))
  assert.ok(kept.includes('TestPlaceId02'), 'the place’s Google id is kept')
  for (const text of ['Invented', 'Test Author', '555 0100', 'photo-one']) assert.ok(!kept.includes(text), `${text} is not stored`)
  await tab(computer, 'Plan')
  step('a place shows what Google Maps says about it, without the other map, and only its id is stored')
}
