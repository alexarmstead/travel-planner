// Runs the real app against the Firebase emulators, with one browser per person or device.
import assert from 'node:assert/strict'
import { chromium, devices } from 'playwright'
import { build, preview } from 'vite'
import { checkAdding, checkCosts, checkGoogle, checkHome, checkOverview, checkTravel } from './travelCosts.mjs'
import { checkPlanning, stubServices, WORKER_URL } from './planning.mjs'

process.env.VITE_EMULATOR = '1'
process.env.VITE_WORKER_URL = WORKER_URL
const outDir = 'dist-e2e'
await build({ build: { outDir }, logLevel: 'error' })
const server = await preview({ build: { outDir }, preview: { port: 4199, strictPort: true, host: '127.0.0.1' } })
const url = `http://127.0.0.1:4199${server.config.base}`

const OWNER = 'owner@example.com'
const PARTNER = 'partner@example.com'
await fetch('http://127.0.0.1:8080/v1/projects/demo-trips/databases/(default)/documents/config/access', {
  method: 'PATCH',
  headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
  body: JSON.stringify({
    fields: { emails: { arrayValue: { values: [OWNER, PARTNER].map((stringValue) => ({ stringValue })) } } },
  }),
}).then((r) => assert.ok(r.ok, 'seed access list'))

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const phone = { ...devices['iPhone SE (3rd gen)'], viewport: { width: 375, height: 667 }, defaultBrowserType: undefined }

const logs = new Map()

async function open(email, { startUrl = url, ...options } = {}) {
  const context = await browser.newContext(options)
  await stubServices(context)
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  logs.set(page, [])
  page.on('console', (m) => logs.get(page).push(m.text().slice(0, 300)))
  page.on('pageerror', (e) => logs.get(page).push(`${e}`))
  await page.goto(startUrl)
  await page.getByRole('button', { name: 'Sign in with Google' }).waitFor()
  await page.evaluate((e) => window.testSignIn(e), email)
  return page
}
const noSidewaysScroll = async (page) =>
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll')
const heading = (page, name) => page.getByRole('heading', { level: 1, name, exact: true })
const hasValue = async (page, label, value) => {
  for (const end = Date.now() + 15_000; Date.now() < end; await page.waitForTimeout(20)) {
    if ((await page.getByLabel(label).inputValue()) === value) return
  }
  assert.fail(`${label} never became ${value}`)
}
const step = (text) => console.log(`✓ ${text}`)

let failed = false
try {
  const iphone = await open(OWNER, phone)
  await iphone.getByRole('button', { name: 'New trip' }).click()
  await iphone.getByLabel('Name').fill('Test trip')
  await iphone.getByRole('button', { name: 'Next' }).click()
  await iphone.getByLabel('Start').fill('2030-03-29')
  await iphone.getByLabel('End').fill('2030-04-15')
  await noSidewaysScroll(iphone)
  await iphone.getByRole('button', { name: 'Create trip' }).click()
  await heading(iphone, 'Test trip').waitFor()
  assert.equal(await iphone.locator('[data-day]').count(), 18)
  await noSidewaysScroll(iphone)
  step('a listed person creates a trip and sees all 18 days')

  await iphone.getByRole('button', { name: 'Details' }).click()
  await iphone.getByLabel('Share with').fill('Partner@Example.com')
  await iphone.getByLabel('What they can do').selectOption('edit')
  await iphone.getByRole('button', { name: 'Share', exact: true }).click()
  await iphone.getByText(PARTNER).waitFor()
  await noSidewaysScroll(iphone)

  const computer = await open(PARTNER)
  await heading(computer, 'Test trip').waitFor()
  step('the partner sees the shared trip')

  await iphone.getByLabel('Name').fill('From the phone')
  let started = Date.now()
  await heading(computer, 'From the phone').waitFor()
  const toComputer = Date.now() - started
  await computer.getByRole('button', { name: 'Details' }).click()
  await computer.getByLabel('Notes').fill('From the computer')
  started = Date.now()
  await hasValue(iphone, 'Notes', 'From the computer')
  const toPhone = Date.now() - started
  assert.ok(toComputer < 2000 && toPhone < 2000, `sync took ${toComputer} and ${toPhone} ms`)
  step(`edits cross in ${toComputer} ms and ${toPhone} ms`)

  await Promise.all([
    iphone.getByLabel('Name').fill('Both kept'),
    computer.getByLabel('Travelers').fill('Ada, Grace'),
  ])
  for (const page of [iphone, computer]) {
    await page.locator('h1', { hasText: 'Both kept' }).waitFor({ state: 'attached' })
    await hasValue(page, 'Travelers', 'Ada, Grace')
  }
  step('simultaneous edits to different fields are both kept')

  // iPhone Duo: outer display, outer landscape, inner portrait, inner landscape, split view.
  for (const [width, height] of [[382, 580], [594, 368], [669, 867], [951, 585], [385, 571]]) {
    await computer.setViewportSize({ width, height })
    await noSidewaysScroll(computer)
    assert.ok(await computer.getByLabel('Notes').isVisible())
  }
  await computer.setViewportSize({ width: 1280, height: 720 })
  step('nothing scrolls sideways at any iPhone Duo size')
  assert.equal(await computer.getByRole('button', { name: 'Delete trip' }).count(), 0)

  const outsider = await open('outsider@example.com')
  await outsider.getByText('No trips yet.').waitFor()
  await outsider.getByRole('button', { name: 'New trip' }).click()
  await outsider.getByLabel('Name').fill('Nope')
  await outsider.getByRole('button', { name: 'Next' }).click()
  await outsider.getByRole('button', { name: 'Create trip' }).click()
  await outsider.getByText('not allowed to create trips').waitFor()
  step('an account not on the list sees nothing and creates nothing')

  for (const page of [iphone, computer]) await page.getByRole('button', { name: 'Done' }).click()
  await checkPlanning({ iphone, computer, step, noSidewaysScroll })
  await checkTravel({ iphone, computer, step, noSidewaysScroll })
  await checkCosts({ iphone, computer, step, noSidewaysScroll })
  await checkAdding({ iphone, computer, step, noSidewaysScroll })
  await checkGoogle({ iphone, computer, step })
  await checkOverview({ iphone, computer, step, noSidewaysScroll })
  await checkHome({ iphone, computer, step, noSidewaysScroll })

  await iphone.getByRole('button', { name: 'Details' }).click()
  await iphone.getByLabel('Share with').fill('Viewer@Example.com')
  await iphone.getByRole('button', { name: 'Share', exact: true }).click()
  await iphone.getByText('viewer@example.com').waitFor()
  await noSidewaysScroll(iphone)
  await iphone.getByRole('button', { name: 'Done' }).click()
  const viewer = await open('viewer@example.com', phone)
  await heading(viewer, 'Both kept').waitFor()
  await viewer.getByText('View only').waitFor()
  await viewer.getByRole('region', { name: 'Sat, Mar 30' }).getByText('City Museum').first().waitFor()
  assert.equal(await viewer.getByRole('button', { name: 'Add to the plan' }).count(), 0)
  assert.equal(await viewer.getByRole('button', { name: 'Costs', exact: true }).count(), 0)
  assert.equal(await viewer.getByText('Tour package').count(), 0)
  await viewer.getByRole('button', { name: 'Plan', exact: true }).click()
  await viewer.locator('[data-day="2030-03-30"]').getByText('City Museum').waitFor()
  assert.ok(await viewer.getByLabel('Locked in, Museum visit').isDisabled())
  await noSidewaysScroll(viewer)
  assert.equal(await viewer.getByText('This trip is not available.').count(), 0)
  await viewer.context().close()
  step('someone the trip is only shown to reads the plan, sees no prices and can change nothing')

  // Records as the rules' owner sees them, and a booking number as an older version of the app kept it.
  const api = 'http://127.0.0.1:8080/v1/projects/demo-trips/databases/(default)/documents'
  const admin = (path, options = {}) => fetch(`${api}/${path}`, { ...options, headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' } }).then((r) => r.json())
  const tripPath = `trips/${(await iphone.evaluate(() => location.hash)).split('/')[2]}`
  const numbers = async (kind) => ((await admin(`${tripPath}/${kind}?pageSize=300`)).documents ?? []).map((d) => [d.name.split('/').pop(), d.fields.confirmation?.stringValue]).filter(([, n]) => n)
  const [[bookedId]] = await numbers('bookings')
  assert.deepEqual(await numbers('items'), [], 'no booking number is left in a plan')
  await admin(`${tripPath}/items/${bookedId}?updateMask.fieldPaths=confirmation`, { method: 'PATCH', body: JSON.stringify({ fields: { confirmation: { stringValue: 'OLD123' } } }) })
  for (const end = Date.now() + 15_000; (await numbers('items')).length; await iphone.waitForTimeout(100)) assert.ok(Date.now() < end, 'an old booking number was not moved')
  assert.equal(Object.fromEntries(await numbers('bookings'))[bookedId], 'OLD123')
  step('booking numbers are kept apart from the plans, and older ones move there')

  await iphone.getByRole('button', { name: 'Details' }).click()
  await iphone.getByLabel('View-only link').click()
  const firstLink = await iphone.getByLabel('Trip link').inputValue()
  await noSidewaysScroll(iphone)
  const guest = await open('guest@example.com', { ...phone, startUrl: firstLink })
  await heading(guest, 'Both kept').waitFor()
  await guest.getByText('View only').waitFor()
  assert.equal(await guest.getByRole('button', { name: 'Costs', exact: true }).count(), 0)
  await iphone.getByText('Joined by link').waitFor()
  await guest.goto('about:blank')
  await guest.goto(firstLink)
  await heading(guest, 'Both kept').waitFor()
  await guest.context().close()
  step('the link signs someone in and opens the trip to look at, and opens it again later')

  await iphone.getByRole('button', { name: 'Replace link' }).click()
  await iphone.waitForFunction((old) => document.querySelector('[aria-label="Trip link"]')?.value !== old, firstLink)
  const late = await open('late@example.com', { startUrl: firstLink })
  await late.getByText('This link no longer works.').waitFor()
  await late.context().close()
  await iphone.getByLabel('View-only link').click()
  await iphone.getByLabel('Trip link').waitFor({ state: 'detached' })
  await iphone.getByRole('button', { name: 'Done' }).click()
  step('a replaced link lets nobody in, and the link can be turned off')

  await iphone.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await iphone.context().setOffline(true)
  await iphone.goto('about:blank')
  await iphone.goto(url)
  await heading(iphone, 'Both kept').waitFor()
  assert.equal(await iphone.locator('[data-day]').count(), 18)
  await iphone.getByText('Offline', { exact: true }).waitFor()
  await iphone.locator('[data-day="2030-03-30"]').getByText('City Museum').waitFor()
  assert.ok(await iphone.getByLabel('Locked in, Museum visit').isDisabled())
  await iphone.getByText('5 min walk').waitFor()
  await iphone.getByRole('button', { name: 'Costs', exact: true }).click()
  await iphone.getByRole('button', { name: /Tour package/ }).first().waitFor()
  await iphone.getByRole('button', { name: 'Plan', exact: true }).click()
  await iphone.getByRole('button', { name: 'Details' }).click()
  assert.ok(await iphone.getByLabel('Name').isDisabled())
  await iphone.getByRole('button', { name: 'Done' }).click()
  step('offline, the app opens from scratch, shows every day, plan, travel time and cost, and locks editing')

  await iphone.context().setOffline(false)
  await iphone.getByText('Offline', { exact: true }).waitFor({ state: 'detached', timeout: 60_000 })
  const remove = async () => {
    await iphone.getByRole('button', { name: 'Details' }).click()
    await iphone.getByRole('button', { name: 'Delete trip' }).click()
    await iphone.getByText('No trips yet.').waitFor()
  }
  await remove()
  await iphone.getByRole('button', { name: 'Undo' }).click()
  await iphone.getByRole('link', { name: /Both kept/ }).click()
  await remove()
  await computer.getByText('This trip is not available.').waitFor({ timeout: 12_000 })
  await computer.getByRole('link', { name: 'All trips' }).click()
  await computer.getByText('No trips yet.').waitFor()
  assert.equal(await computer.getByText('not saved').count(), 0)
  step('delete can be undone, then reaches the other device')
} catch (error) {
  failed = true
  console.error(error)
  for (const page of browser.contexts().flatMap((c) => c.pages())) {
    console.error('---', page.url(), '\n', await page.locator('body').innerText().catch(() => ''), logs.get(page).slice(-15).join('\n'))
  }
}
await browser.close()
await server.close()
process.exit(failed ? 1 : 0)
