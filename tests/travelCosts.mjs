// Travel time and costs, on the phone and the computer that share the trip from planning.mjs.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { lastNotes, synced } from './planning.mjs'

const sheet = (page) => page.getByRole('dialog')
const tab = (page, name) => page.getByRole('button', { name, exact: true }).click()
const done = (page) => sheet(page).getByRole('button', { name: 'Done' }).click()
const onDay = (page, day, text) => page.locator(`section[data-day="${day}"]`).getByText(text)
const DAY = '2030-03-30'

export async function checkTravel({ iphone, computer, step, noSidewaysScroll }) {
  await computer.getByRole('group', { name: 'Days' }).getByRole('button', { name: 'All' }).click()
  await computer.getByLabel('View').selectOption('agenda')

  await onDay(iphone, DAY, 'City Museum').click()
  await sheet(iphone).getByLabel('Start time').fill('10:00')
  await sheet(iphone).getByLabel('End time').fill('11:00')
  await done(iphone)
  await tab(iphone, 'Places')
  await iphone.getByRole('listitem').filter({ hasText: 'Hill Cafe' }).getByRole('button', { name: 'Add to day' }).click()
  await sheet(iphone).getByLabel('Start', { exact: true }).fill(DAY)
  await sheet(iphone).getByLabel('Start time').fill('11:10')
  await sheet(iphone).getByRole('button', { name: 'Add', exact: true }).click()
  for (const page of [iphone, computer]) {
    await onDay(page, DAY, '~25 min drive · 14 km').waitFor()
    await onDay(page, DAY, 'Tight').waitFor()
  }
  await noSidewaysScroll(iphone)
  step('two plans on a day get a travel time on both devices, with Tight when the gap is short')

  await onDay(iphone, DAY, '~25 min drive').click()
  await onDay(computer, DAY, '~2h 20m walk · 11 km').waitFor()
  await computer.getByRole('button', { name: 'Edit travel to Hill Cafe' }).click()
  await sheet(computer).getByLabel('Your own time').fill('5')
  await onDay(iphone, DAY, /^5 min walk$/).waitFor()
  await onDay(iphone, DAY, 'Tight').waitFor({ state: 'detached' })
  await done(computer)
  step('a tap switches to walking, and typed minutes win')
}

export async function checkAdding({ iphone, computer, step, noSidewaysScroll }) {
  await tab(computer, 'Plan')
  const chip = computer.getByRole('group', { name: 'Places to add' }).getByRole('button', { name: 'Quiet cove' })
  await chip.scrollIntoViewIfNeeded()
  const [from, to] = [await chip.boundingBox(), await computer.locator('[data-drop-day="2030-04-02"]').boundingBox()]
  await computer.mouse.move(from.x + 20, from.y + 20)
  await computer.mouse.down()
  await computer.mouse.move(from.x + 40, from.y + 30, { steps: 3 })
  await computer.mouse.move(to.x + 10, to.y + 20, { steps: 5 })
  await computer.locator('[data-drop-over][data-drop-day="2030-04-02"]').waitFor()
  await computer.mouse.up()
  await onDay(iphone, '2030-04-02', 'Quiet cove').waitFor()
  await chip.waitFor({ state: 'detached' })
  assert.equal(await sheet(computer).count(), 0)
  await noSidewaysScroll(iphone)
  step('a saved place dragged onto a day becomes a plan on both devices')

  const helper = (page) => page.getByRole('region', { name: 'Assistant' })
  await tab(computer, 'Assistant')
  await helper(computer).getByRole('button', { name: 'Suggest a plan' }).click()
  await helper(computer).getByText('7:00 PM · River Walk').waitFor()
  await helper(computer).getByText(/Open 6:00 – 9:00 PM · Close to that day’s plans/).waitFor()
  assert.equal(await helper(computer).getByText('After closing').count(), 0)
  await helper(computer).getByText('Google Maps', { exact: true }).waitFor()
  await helper(computer).getByText('One place fits your first evening.').waitFor()
  await helper(computer).getByLabel('Tell the assistant what to change').fill('Make it later')
  await helper(computer).getByRole('button', { name: 'Send' }).click()
  await helper(computer).getByText('Moved it later, after “Make it later”.').waitFor()
  await helper(computer).getByText(/7:30 PM · River Walk/).waitFor()
  assert.equal(await helper(computer).getByText('Too late').count(), 0)
  await helper(computer).getByRole('list', { name: 'Remembered' }).getByText('Prefers later evenings').waitFor()
  // Leaving the tab and coming back keeps the proposal.
  await tab(computer, 'Costs')
  await tab(computer, 'Assistant')
  for (const [width, height] of [[382, 580], [594, 368], [669, 867], [951, 585], [385, 571], [1280, 720]]) {
    await computer.setViewportSize({ width, height })
    await noSidewaysScroll(computer)
  }
  await helper(computer).getByRole('button', { name: 'Add 1 to plan' }).click()
  await onDay(computer, '2030-03-29', 'River Walk').waitFor()
  await onDay(iphone, '2030-03-29', 'River Walk').waitFor()
  // With every suggestion added, the talk goes on about the plans now on the calendar.
  await tab(computer, 'Assistant')
  await helper(computer).getByLabel('Tell the assistant what to change').fill('River Walk earlier please')
  await helper(computer).getByRole('button', { name: 'Send' }).click()
  await helper(computer).getByText('6:00 PM · River Walk').waitFor()
  await helper(computer).getByText(/Moves from Fri, Mar 29 7:30 PM · Open 6:00 – 9:00 PM · Earlier, as asked/).waitFor()
  await helper(computer).getByText('Here is the plan as it stands now. I left out 1').waitFor()
  await helper(computer).getByRole('button', { name: 'Apply 1 change' }).click()
  await onDay(iphone, '2030-03-29', /6:00 PM – 7:00 PM/).waitFor()
  await tab(iphone, 'Assistant')
  await helper(iphone).getByRole('region', { name: 'Feedback' }).getByText('Make it later').first().waitFor()
  await helper(iphone).getByRole('list', { name: 'Remembered' }).getByText('Prefers later evenings').waitFor()
  await helper(iphone).getByRole('button', { name: 'Suggest a plan' }).click()
  await helper(iphone).getByRole('button', { name: 'Suggest again' }).waitFor()
  assert.deepEqual(lastNotes.get(iphone.context()), ['Prefers later evenings'])
  await noSidewaysScroll(iphone)
  await helper(iphone).getByRole('button', { name: 'Forget: Prefers later evenings' }).click()
  await helper(iphone).getByText('Prefers later evenings', { exact: true }).waitFor({ state: 'detached' })
  await tab(iphone, 'Plan')
  await onDay(iphone, '2030-03-29', 'River Walk').click()
  await sheet(iphone).getByLabel('Type').selectOption('food')
  await sheet(iphone).getByLabel('Reservation made').click()
  await done(iphone)
  await onDay(computer, '2030-03-29', /6:00 PM – 7:30 PM · Reservation made/).waitFor()
  step('the assistant keeps to opening hours, takes feedback, moves plans already made, remembers for both people, and changes nothing until asked; a restaurant runs 90 minutes and shows its reservation')
}

export async function checkOverview({ iphone, computer, step, noSidewaysScroll }) {
  await tab(iphone, 'Overview')
  const day = iphone.getByRole('region', { name: 'Sat, Mar 30' })
  for (const text of ['Hill Cafe', '5 min walk', '$100 per person · $200 total', 'Phone edit', 'Testville']) await day.getByText(text).first().waitFor()
  assert.match(await day.getByRole('link', { name: 'Google Maps' }).first().getAttribute('href'), /google\.com\/maps|maps\.app\.goo\.gl/)
  await noSidewaysScroll(iphone)
  await tab(iphone, 'Plan')
  step('the overview shows each day with the details of its places')

  await tab(computer, 'Overview')
  await computer.getByRole('button', { name: 'Flights' }).click()
  await sheet(computer).getByRole('cell', { name: 'XX 1' }).waitFor()
  await sheet(computer).getByRole('cell', { name: 'Los Angeles Airport' }).waitFor()
  await done(computer)
  const save = async (name) => {
    const [download] = await Promise.all([computer.waitForEvent('download'), computer.getByRole('button', { name }).click()])
    return download.path()
  }
  const ics = await readFile(await save('Calendar file'), 'utf8')
  assert.ok(ics.startsWith('BEGIN:VCALENDAR') && ics.includes('SUMMARY:XX 1') && !ics.includes('$'), 'calendar file')
  const backup = await save('Export backup')
  assert.ok(!(await readFile(backup, 'utf8')).includes('example.com'), 'no emails in the backup')
  step('tables open, and the calendar file and backup download')

  const before = computer.url()
  await computer.getByLabel('Backup file').setInputFiles(backup)
  await computer.waitForURL((url) => url.href !== before)
  await tab(computer, 'Overview')
  await computer.getByRole('region', { name: 'Sat, Mar 30' }).getByText('$100 per person · $200 total').waitFor()
  await computer.getByRole('button', { name: 'Details' }).click()
  await sheet(computer).getByRole('button', { name: 'Delete trip' }).click()
  await computer.getByRole('link').first().click()
  await computer.getByRole('button', { name: 'Undo' }).waitFor({ state: 'detached', timeout: 12_000 })
  assert.equal(computer.url(), before)
  step('a backup imports as a new trip with its plans and prices')
}

export async function checkGoogle({ iphone, computer, step }) {
  await computer.locator('section[data-day="2030-04-12"]').getByRole('list', { name: 'From Google Calendar' }).getByText(/Dentist · \d+:00 [AP]M – \d+:00 [AP]M/).first().waitFor()
  await onDay(iphone, '2030-04-12', /Dentist/).first().waitFor()
  await onDay(iphone, DAY, 'City Museum').click()
  await sheet(iphone).getByLabel('Title').fill('Museum visit')
  await done(iphone)
  for (const end = Date.now() + 15_000; Date.now() < end; await iphone.waitForTimeout(100)) {
    if (synced.get(computer.context())?.some((e) => e.title.startsWith('Museum visit'))) break
  }
  const sent = synced.get(computer.context())
  assert.ok(sent.some((e) => e.title.startsWith('Museum visit')), 'the other person’s calendar gets the change by itself')
  assert.ok(!JSON.stringify(sent).includes('amount'), 'no prices go to Google')
  step('plans go to Google Calendar by themselves, and each person’s own events show to both')
}

export async function checkCosts({ iphone, computer, step, noSidewaysScroll }) {
  const total = (page, label, amount) =>
    page.getByLabel('Totals').locator('div', { hasText: label }).getByText(amount, { exact: true }).waitFor()
  await onDay(iphone, DAY, 'Hill Cafe').click()
  await sheet(iphone).getByLabel('Price (USD)').fill('100')
  await sheet(iphone).getByRole('button', { name: 'Per person' }).click()
  await sheet(iphone).getByText('$100 per person · $200 total').waitFor()
  await noSidewaysScroll(iphone)
  await done(iphone)
  await tab(computer, 'Costs')
  await total(computer, 'Tentative', '$200')
  await total(computer, 'Locked in', '$0')
  await iphone.getByLabel('Locked in, Hill Cafe').click()
  await total(computer, 'Tentative', '$0')
  await total(computer, 'Locked in', '$200')
  await computer.getByRole('list', { name: 'Price missing' }).getByText('XX 1').waitFor()
  step('locking a plan in moves its price between the totals')

  await computer.getByRole('button', { name: 'New cost' }).click()
  await sheet(computer).getByLabel('Name').fill('Tour package')
  await sheet(computer).getByLabel('Price (USD)').fill('12,500')
  await sheet(computer).getByRole('button', { name: 'Per person' }).click()
  await sheet(computer).getByRole('button', { name: 'Add', exact: true }).click()
  await tab(iphone, 'Costs')
  await total(iphone, 'Combined', '$25,200')
  await iphone.getByRole('button', { name: /Tour package/ }).click()
  await sheet(iphone).getByRole('button', { name: 'Add payment' }).click()
  await sheet(iphone).getByLabel('Amount').fill('5000')
  await sheet(iphone).getByLabel('Due').fill('2020-01-01')
  await computer.getByText('Overdue').waitFor()
  await sheet(iphone).getByLabel('Paid', { exact: true }).click()
  await sheet(iphone).getByText('$5,000 paid · $20,000 balance due').waitFor()
  await noSidewaysScroll(iphone)
  await computer.getByText('$20,200', { exact: true }).waitFor()
  await computer.getByText('Overdue').waitFor({ state: 'detached' })
  await done(iphone)
  await noSidewaysScroll(iphone)
  step('a payment comes off the balance on both devices once it is marked paid')

  for (const [width, height] of [[382, 580], [594, 368], [669, 867], [951, 585], [385, 571], [1280, 720]]) {
    await computer.setViewportSize({ width, height })
    await noSidewaysScroll(computer)
  }
  await tab(iphone, 'Plan')
  await onDay(iphone, DAY, 'Hill Cafe').click()
  await sheet(iphone).getByRole('button', { name: 'Delete', exact: true }).click()
  await tab(iphone, 'Costs')
  await total(iphone, 'Combined', '$25,000')
  await iphone.getByRole('button', { name: 'Undo' }).click()
  await total(iphone, 'Combined', '$25,200')
  await tab(iphone, 'Plan')
  assert.equal(await iphone.getByText('not saved').count(), 0)
  step('a deleted plan takes its price along, and Undo brings both back')
}
