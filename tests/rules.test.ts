import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

const OWNER = 'owner@example.com'
const PARTNER = 'partner@example.com'
const OUTSIDER = 'outsider@example.com'
const VIEWER = 'viewer@example.com'
let env: RulesTestEnvironment

const as = (email: string, verified = true) =>
  env.authenticatedContext(email, { email, email_verified: verified }).firestore()
const nobody = () => env.unauthenticatedContext().firestore()
const stamp = (email: string) => ({ updatedAt: serverTimestamp(), updatedBy: email })
const trip = (email: string) => ({
  name: 'Test trip',
  startDate: '2030-01-01',
  endDate: '2030-01-05',
  travelerNames: [],
  notes: '',
  ownerEmail: email,
  memberEmails: [email],
  ...stamp(email),
})
const mine = (email: string) => query(collection(as(email), 'trips'), where('memberEmails', 'array-contains', email))

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(() => env?.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (admin) => {
    const db = admin.firestore()
    await setDoc(doc(db, 'config/access'), { emails: [OWNER, PARTNER] })
    await setDoc(doc(db, 'trips/t1'), { ...trip(OWNER), memberEmails: [OWNER, PARTNER] })
    await setDoc(doc(db, 'trips/t1/items/i1'), { title: 'Dinner' })
  })
})

describe('access list', () => {
  it('cannot be read or changed by anyone', async () => {
    await assertFails(getDoc(doc(as(OWNER), 'config/access')))
    await assertFails(setDoc(doc(as(OWNER), 'config/access'), { emails: [OUTSIDER] }))
  })
})

describe('creating a trip', () => {
  it('works for a verified, listed email', () =>
    assertSucceeds(setDoc(doc(as(OWNER), 'trips/new'), trip(OWNER))))
  it('fails for an unlisted email', () => assertFails(setDoc(doc(as(OUTSIDER), 'trips/new'), trip(OUTSIDER))))
  it('fails for an unverified email', () => assertFails(setDoc(doc(as(OWNER, false), 'trips/new'), trip(OWNER))))
  it('fails when signed out', () => assertFails(setDoc(doc(nobody(), 'trips/new'), trip(OWNER))))
  it('fails in another person’s name', () => assertFails(setDoc(doc(as(PARTNER), 'trips/new'), trip(OWNER))))
  it('fails with reversed dates or extra fields', async () => {
    await assertFails(setDoc(doc(as(OWNER), 'trips/new'), { ...trip(OWNER), endDate: '2029-01-01' }))
    await assertFails(setDoc(doc(as(OWNER), 'trips/new'), { ...trip(OWNER), extra: 1 }))
  })
})

describe('reading', () => {
  it('works for both members, by list and by record', async () => {
    for (const email of [OWNER, PARTNER]) {
      await assertSucceeds(getDocs(mine(email)))
      await assertSucceeds(getDoc(doc(as(email), 'trips/t1')))
      await assertSucceeds(getDoc(doc(as(email), 'trips/t1/items/i1')))
    }
  })
  it('gives everyone else nothing', async () => {
    for (const db of [as(OUTSIDER), as(PARTNER, false), nobody()]) {
      await assertFails(getDoc(doc(db, 'trips/t1')))
      await assertFails(getDocs(collection(db, 'trips')))
      await assertFails(getDoc(doc(db, 'trips/t1/items/i1')))
      await assertFails(getDocs(collection(db, 'trips/t1/items')))
    }
  })
})

describe('changing a trip', () => {
  const change = (email: string, fields: object) => updateDoc(doc(as(email), 'trips/t1'), { ...fields, ...stamp(email) })

  it('works for the partner, including adding a person', async () => {
    await assertSucceeds(change(PARTNER, { name: 'New name' }))
    await assertSucceeds(change(PARTNER, { memberEmails: arrayUnion('friend@example.com') }))
  })
  it('fails for an outsider', () => assertFails(change(OUTSIDER, { memberEmails: arrayUnion(OUTSIDER) })))
  it('cannot change or remove the owner', async () => {
    await assertFails(change(PARTNER, { ownerEmail: PARTNER }))
    await assertFails(change(PARTNER, { memberEmails: [PARTNER] }))
  })
  it('cannot drop a field or sign as someone else', async () => {
    await assertFails(change(OWNER, { startDate: deleteField() }))
    await assertFails(updateDoc(doc(as(PARTNER), 'trips/t1'), { name: 'x', ...stamp(OWNER) }))
  })
  it('stops when a member is removed', async () => {
    await assertSucceeds(change(OWNER, { memberEmails: [OWNER] }))
    await assertFails(getDoc(doc(as(PARTNER), 'trips/t1')))
    await assertFails(change(PARTNER, { name: 'x' }))
  })
})

describe('records under a trip', () => {
  const item = (email: string) => ({ title: 'Museum', ...stamp(email) })
  it('are writable by members only', async () => {
    await assertSucceeds(setDoc(doc(as(PARTNER), 'trips/t1/items/i2'), item(PARTNER)))
    await assertSucceeds(deleteDoc(doc(as(PARTNER), 'trips/t1/items/i1')))
    await assertFails(setDoc(doc(as(OUTSIDER), 'trips/t1/items/i3'), item(OUTSIDER)))
  })
})

describe('costs and routes', () => {
  const cost = (email: string) => ({ label: 'Package', amount: 100, payments: {}, ...stamp(email) })
  it('are kept from everyone but the members', async () => {
    for (const path of ['trips/t1/costs/c1', 'trips/t1/legs/drive_1_2_3_4']) {
      await assertSucceeds(setDoc(doc(as(OWNER), path), cost(OWNER)))
      await assertSucceeds(getDoc(doc(as(PARTNER), path)))
      for (const db of [as(OUTSIDER), as(PARTNER, false), nobody()]) {
        await assertFails(getDoc(doc(db, path)))
        await assertFails(setDoc(doc(db, path), cost(OUTSIDER)))
        await assertFails(deleteDoc(doc(db, path)))
      }
    }
  })
  it('take a change to one payment, signed by whoever makes it', async () => {
    await assertSucceeds(setDoc(doc(as(OWNER), 'trips/t1/costs/c1'), cost(OWNER)))
    const change = { 'payments.p1.amount': 50 }
    await assertSucceeds(updateDoc(doc(as(PARTNER), 'trips/t1/costs/c1'), { ...change, ...stamp(PARTNER) }))
    await assertFails(updateDoc(doc(as(PARTNER), 'trips/t1/costs/c1'), change))
    await assertFails(updateDoc(doc(as(PARTNER), 'trips/t1/costs/c1'), { ...change, ...stamp(OWNER) }))
  })
})

describe('a person who may only look', () => {
  const change = (email: string, fields: object) => updateDoc(doc(as(email), 'trips/t1'), { ...fields, ...stamp(email) })
  const item = (email: string) => ({ title: 'Museum', ...stamp(email) })
  beforeEach(() =>
    env.withSecurityRulesDisabled(async (admin) => {
      const db = admin.firestore()
      await updateDoc(doc(db, 'trips/t1'), { memberEmails: [OWNER, PARTNER, VIEWER], viewerEmails: [VIEWER] })
      for (const kind of ['costs', 'bookings', 'busy', 'assistant', 'link', 'joins', 'places', 'legs']) await setDoc(doc(db, `trips/t1/${kind}/r1`), { label: 'x' })
    }),
  )

  it('is added by a member, with the trip still valid', async () => {
    await assertSucceeds(change(PARTNER, { memberEmails: arrayUnion('friend@example.com'), viewerEmails: arrayUnion('friend@example.com') }))
    await assertSucceeds(getDoc(doc(as('friend@example.com'), 'trips/t1')))
  })
  it('reads the trip, its plans, places and routes', async () => {
    await assertSucceeds(getDocs(mine(VIEWER)))
    await assertSucceeds(getDoc(doc(as(VIEWER), 'trips/t1')))
    for (const kind of ['items', 'places', 'legs']) await assertSucceeds(getDocs(collection(as(VIEWER), `trips/t1/${kind}`)))
  })
  it('never sees prices, booking numbers, the link, other people’s calendars or the assistant’s chats', async () => {
    for (const kind of ['costs', 'bookings', 'busy', 'assistant', 'link', 'joins']) {
      await assertFails(getDoc(doc(as(VIEWER), `trips/t1/${kind}/r1`)))
      await assertFails(getDocs(collection(as(VIEWER), `trips/t1/${kind}`)))
      await assertSucceeds(getDoc(doc(as(PARTNER), `trips/t1/${kind}/r1`)))
    }
  })
  it('changes nothing: not the trip, not a plan, not who may edit', async () => {
    await assertFails(change(VIEWER, { name: 'Mine now' }))
    await assertFails(change(VIEWER, { viewerEmails: [] }))
    await assertFails(change(VIEWER, { memberEmails: arrayUnion(OUTSIDER) }))
    await assertFails(setDoc(doc(as(VIEWER), 'trips/t1/items/i2'), item(VIEWER)))
    await assertFails(updateDoc(doc(as(VIEWER), 'trips/t1/items/i1'), item(VIEWER)))
    await assertFails(deleteDoc(doc(as(VIEWER), 'trips/t1/items/i1')))
    await assertFails(setDoc(doc(as(VIEWER), 'trips/t1/legs/r2'), item(VIEWER)))
  })
  it('can be made an editor, or removed, by a member', async () => {
    await assertSucceeds(change(OWNER, { viewerEmails: [] }))
    await assertSucceeds(setDoc(doc(as(VIEWER), 'trips/t1/items/i2'), item(VIEWER)))
    await assertSucceeds(change(PARTNER, { memberEmails: [OWNER, PARTNER], viewerEmails: [] }))
    await assertFails(getDoc(doc(as(VIEWER), 'trips/t1')))
  })
  it('cannot be the owner', () => assertFails(change(PARTNER, { viewerEmails: [OWNER] })))
})

describe('joining by link', () => {
  const CODE = 'c0de'
  const FRIEND = 'friend@example.com'
  const setLink = (code?: string) =>
    env.withSecurityRulesDisabled(async (admin) => {
      const link = doc(admin.firestore(), 'trips/t1/link/view')
      await (code ? setDoc(link, { code }) : deleteDoc(link))
    })
  const join = (email: string, code: string, { fields = {}, shown = email, db = as(email) }: { fields?: object; shown?: string; db?: ReturnType<typeof as> } = {}) => {
    const batch = writeBatch(db)
    batch.set(doc(db, `trips/t1/joins/${shown}`), { code, ...stamp(email) })
    batch.update(doc(db, 'trips/t1'), { memberEmails: arrayUnion(email), viewerEmails: arrayUnion(email), ...stamp(email), ...fields })
    return batch.commit()
  }
  beforeEach(() => setLink(CODE))

  it('lets someone with the code in, to look only', async () => {
    await assertFails(getDoc(doc(as(FRIEND), 'trips/t1')))
    await assertSucceeds(join(FRIEND, CODE))
    await assertSucceeds(getDocs(mine(FRIEND)))
    await assertSucceeds(getDocs(collection(as(FRIEND), 'trips/t1/items')))
    for (const kind of ['costs', 'bookings', 'link', 'joins']) await assertFails(getDocs(collection(as(FRIEND), `trips/t1/${kind}`)))
    await assertFails(updateDoc(doc(as(FRIEND), 'trips/t1'), { viewerEmails: [], ...stamp(FRIEND) }))
    await assertSucceeds(join('second@example.com', CODE))
  })
  it('fails with a wrong or missing code, or without signing in', async () => {
    await assertFails(join(FRIEND, 'wrong'))
    await assertFails(updateDoc(doc(as(FRIEND), 'trips/t1'), { memberEmails: arrayUnion(FRIEND), viewerEmails: arrayUnion(FRIEND), ...stamp(FRIEND) }))
    await assertFails(join(FRIEND, CODE, { db: as(FRIEND, false) }))
    await assertFails(join(FRIEND, CODE, { db: nobody() }))
  })
  it('gives nothing more than looking', async () => {
    const both = [OWNER, PARTNER, FRIEND]
    await assertFails(join(FRIEND, CODE, { fields: { viewerEmails: [] } }))
    await assertFails(join(FRIEND, CODE, { fields: { memberEmails: [...both, OUTSIDER], viewerEmails: [FRIEND] } }))
    await assertFails(join(FRIEND, CODE, { fields: { memberEmails: [OWNER, FRIEND], viewerEmails: [FRIEND] } }))
    await assertFails(join(FRIEND, CODE, { fields: { viewerEmails: [PARTNER, FRIEND] } }))
    await assertFails(join(FRIEND, CODE, { fields: { name: 'Mine' } }))
    await assertFails(join(FRIEND, CODE, { shown: OUTSIDER }))
  })
  it('stops when the link is replaced or turned off, even for someone who used it before', async () => {
    await assertSucceeds(join(FRIEND, CODE))
    await assertSucceeds(updateDoc(doc(as(OWNER), 'trips/t1'), { memberEmails: [OWNER, PARTNER], viewerEmails: [], ...stamp(OWNER) }))
    await setLink('new')
    await assertFails(join(FRIEND, CODE))
    await assertFails(updateDoc(doc(as(FRIEND), 'trips/t1'), { memberEmails: arrayUnion(FRIEND), viewerEmails: arrayUnion(FRIEND), ...stamp(FRIEND) }))
    await setLink()
    await assertFails(join(FRIEND, 'new'))
  })
  it('is made and ended by people who can edit', async () => {
    await assertSucceeds(setDoc(doc(as(PARTNER), 'trips/t1/link/view'), { code: 'x', ...stamp(PARTNER) }))
    await assertSucceeds(deleteDoc(doc(as(PARTNER), 'trips/t1/link/view')))
    await assertFails(setDoc(doc(as(OUTSIDER), 'trips/t1/link/view'), { code: 'x', ...stamp(OUTSIDER) }))
  })
})

describe('deleting a trip', () => {
  const withRecords = (email: string) => {
    const db = as(email)
    const batch = writeBatch(db)
    batch.delete(doc(db, 'trips/t1/items/i1'))
    batch.delete(doc(db, 'trips/t1'))
    return batch.commit()
  }
  it('takes its records along, for the owner only', async () => {
    await assertFails(withRecords(PARTNER))
    await assertSucceeds(withRecords(OWNER))
  })
  it('is for the owner only', async () => {
    await assertFails(deleteDoc(doc(as(PARTNER), 'trips/t1')))
    await assertFails(deleteDoc(doc(as(OUTSIDER), 'trips/t1')))
    await assertSucceeds(deleteDoc(doc(as(OWNER), 'trips/t1')))
  })
})
