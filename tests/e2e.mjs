// Runs the real app against the Firebase emulators, with one browser per person or device.
import assert from 'node:assert/strict'
import { chromium, devices } from 'playwright'
import { build, preview } from 'vite'

process.env.VITE_EMULATOR = '1'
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

const browser = await chromium.launch()
const phone = { ...devices['iPhone SE (3rd gen)'], viewport: { width: 375, height: 667 }, defaultBrowserType: undefined }

async function open(email, options = {}) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  await page.goto(url)
  await page.getByRole('button', { name: 'Sign in with Google' }).waitFor()
  await page.evaluate((e) => window.testSignIn(e), email)
  return page
}
const noSidewaysScroll = async (page) =>
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll')
const heading = (page, name) => page.getByRole('heading', { level: 1, name, exact: true })
const step = (text) => console.log(`✓ ${text}`)

let failed = false
try {
  const iphone = await open(OWNER, phone)
  await iphone.getByRole('button', { name: 'New trip' }).click()
  await iphone.getByLabel('Name').fill('Test trip')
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
  await iphone.getByRole('button', { name: 'Add', exact: true }).click()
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
  await iphone.locator('main p', { hasText: 'From the computer' }).waitFor({ state: 'attached' })
  const toPhone = Date.now() - started
  assert.ok(toComputer < 2000 && toPhone < 2000, `sync took ${toComputer} and ${toPhone} ms`)
  step(`edits cross in ${toComputer} ms and ${toPhone} ms`)

  await Promise.all([
    iphone.getByLabel('Name').fill('Both kept'),
    computer.getByLabel('Travelers').fill('Ada, Grace'),
  ])
  for (const page of [iphone, computer]) {
    await page.locator('h1', { hasText: 'Both kept' }).waitFor({ state: 'attached' })
    await page.locator('main p', { hasText: 'Ada, Grace' }).waitFor({ state: 'attached' })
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
  await outsider.getByRole('button', { name: 'Create trip' }).click()
  await outsider.getByText('not allowed to create trips').waitFor()
  step('an account not on the list sees nothing and creates nothing')

  await iphone.getByRole('button', { name: 'Done' }).click()
  await iphone.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await iphone.context().setOffline(true)
  await iphone.goto('about:blank')
  await iphone.goto(url)
  await heading(iphone, 'Both kept').waitFor()
  assert.equal(await iphone.locator('[data-day]').count(), 18)
  await iphone.getByText('Offline', { exact: true }).waitFor()
  await iphone.getByRole('button', { name: 'Details' }).click()
  assert.ok(await iphone.getByLabel('Name').isDisabled())
  await iphone.getByRole('button', { name: 'Done' }).click()
  step('offline, the app opens from scratch, shows every day, and locks editing')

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
  step('delete can be undone, then reaches the other device')
} catch (error) {
  failed = true
  console.error(error)
}
await browser.close()
await server.close()
process.exit(failed ? 1 : 0)
