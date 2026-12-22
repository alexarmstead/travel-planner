// Travel time and costs, on the phone and the computer that share the trip from planning.mjs.
import assert from 'node:assert/strict'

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
  await sheet(iphone).getByLabel('Paid', { exact: true }).check()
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
