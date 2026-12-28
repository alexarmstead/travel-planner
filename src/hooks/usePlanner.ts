import { findAddress } from '../data/search'
import { milesText } from '../lib/distance'
import { kmBetween } from '../lib/travel'
import { useMemo, useRef, useState } from 'react'
import { assistant as assistantStore, home as homeStore, items as itemStore, places as placeStore, removeItem, updateOrder } from '../data/records'
import type { Trip } from '../data/trips'
import { addDays, daysBetween, formatDay, todayIso } from '../lib/dates'
import type { View } from '../lib/grid'
import { blankItem } from '../lib/draft'
import type { AssistantMemory } from '../lib/memory'
import { busyOnDay, withoutPlanned } from '../lib/gcal'
import { deviceZone, zoneAt } from '../lib/zones'
import { zoneOnDay, retyped } from '../lib/items'
import { hasTwoPlaces, itemDays, itemsOnDay, itemTitle, matchesStatus, moveItem, planDays, reorder } from '../lib/items'
import { centerOf } from '../lib/near'
import { findSaved } from '../lib/photon'
import { carryDays } from '../lib/carry'
import { formatTime } from '../lib/times'
import { numberedPins } from '../lib/pins'
import { pairKey, type Leg, HOME_ID, homePlace } from '../lib/travel'
import type { CostFields, Item, ItemFields, ItemType, Place, PlaceFields, StatusFilter, TravelChoice, HomeFields } from '../lib/types'
import { useCosts } from './useCosts'
import type { Deletion } from './useDelayedDelete'
import { SIDE_BY_SIDE, useMedia } from './useMedia'
import { useRecords } from './useRecords'
import { useGoogleSync } from './useGoogleSync'
import { useTravel } from './useTravel'
import { useTripArea } from './useTripArea'

export type OpenSheet =
  | { kind: 'trip' }
  /** What is still to be booked or paid. */
  | { kind: 'toBook' }
  /** A draft that fits the saved places without a day around what is planned. */
  | { kind: 'arrange' }
  | { kind: 'item' | 'place' | 'cost'; id: string }
  | { kind: 'newCost' }
  | { kind: 'table'; table: 'flights' | 'hotels' | 'costs' }
  | { kind: 'travel'; itemId: string; fromId: string; toId: string }
  /** One box for a link, a confirmation or a few words. */
  | { kind: 'add'; date?: string; time?: string; text?: string; onAdd?: () => void }
  | { kind: 'newItem'; draft: ItemFields; onAdd?: () => void }
  | { kind: 'newPlace'; draft: PlaceFields }

export type Tab = 'plan' | 'places' | 'costs' | 'overview' | 'assistant'

/** A place on its way onto the calendar, which then fills the screen. Without an id it is not saved until it lands. */
export interface Carry {
  place: Place
  /** The first day shown, and how many. */
  from: string
  count: number
  nights?: number
  more?: Partial<ItemFields>
  /** The plan it became, once it has landed. */
  itemId?: string
  /** Where to return when nothing was added. */
  backTo: Tab
  onAdd?: () => void
}

/** What is highlighted. `from` says where it was picked, so the other side can move to it. */
export interface Selection {
  itemId?: string
  placeIds: string[]
  from: 'map' | 'list'
}

interface Options {
  trip: Trip
  offline: boolean
  /** True for someone the trip is only shown to. */
  viewer?: boolean
  hiddenId?: string
  onError: (error: unknown) => void
  onLost: () => void
  onRemove: (deletion: Deletion) => void
  /** Says what was just done, with a way to take it back. */
  onDone: (text: string, undo: () => void) => void
}

const withoutId = ({ id: _, ...fields }: Place): PlaceFields => fields

/** Everything the calendar, the map and the sheets share for one trip. */
export function usePlanner({ trip, offline: disconnected, viewer = false, hiddenId, onError, onLost, onRemove, onDone }: Options) {
  // Whatever cannot be changed offline cannot be changed by someone who may only look.
  const offline = disconnected || viewer
  const records = useRecords(trip.id, hiddenId, onLost, viewer)
  const { placeMap } = records
  /** The records as they are now, for an Undo that comes later. */
  const live = useRef(records)
  live.current = records
  const days = useMemo(() => planDays(trip.startDate, trip.endDate, records.items), [trip, records.items])
  const today = todayIso()
  // Beside the map there is room for the trip's days on the clock; a phone starts on the agenda.
  const sideBySide = useMedia(SIDE_BY_SIDE)

  const [picked, setPicked] = useState(today >= trip.startDate && today <= trip.endDate ? today : '')
  const [lastDay, setLastDay] = useState(picked || trip.startDate)
  const [chosenView, setView] = useState<View>()
  const [status, setStatus] = useState<StatusFilter>('all')
  const [tab, setTab] = useState<Tab>(viewer ? 'overview' : 'plan')
  const [selection, setSelection] = useState<Selection>()
  const [sheet, setSheet] = useState<OpenSheet>()
  const [carry, setCarry] = useState<Carry>()
  const [placing, setPlacing] = useState<string>()
  const [dragging, setDragging] = useState(false)

  /** The picked day, or empty for the whole trip. */
  const day = days.includes(picked) ? picked : ''
  const focusDay = day || (days.includes(lastDay) ? lastDay : days[0])
  const items = useMemo(() => records.items.filter((i) => matchesStatus(i, status)), [records.items, status])
  const pins = useMemo(() => numberedPins(items, day ? [day] : days, placeMap), [items, day, days, placeMap])

  /** Where the trip starts and ends, as a place the ways can lead from and to. */
  const home = useMemo(() => records.home && homePlace(records.home), [records.home])
  const homeEnds = useMemo(() => {
    if (!home || !days.length) return undefined
    // The trip leaves home on the first day with anything planned and is back on the last, even when its dates are set wider.
    const used = records.items.flatMap((i) => [i.start.date, i.end.date]).filter((d) => days.includes(d)).sort()
    return { place: home, first: used[0] ?? days[0], last: used.at(-1) ?? days[days.length - 1] }
  }, [home, days, records.items])
  const travel = useTravel({ tripId: trip.id, items, days, day, placeMap, home: homeEnds, routes: records.routes, ready: records.routesReady && records.loaded, offline })
  const pricing = useCosts({ trip, costs: records.costs, onError, onRemove })

  const google = useGoogleSync({ trip, items: records.items, placeMap, busy: records.busy, ready: records.loaded && !records.unknown, offline })
  /** Each person's own Google Calendar events on a day. */
  const busyOn = (d: string) => {
    const planned = itemsOnDay(records.items, d).flatMap((i) => [itemTitle(i, placeMap), placeMap.get(i.placeId)?.name ?? ''])
    return withoutPlanned(busyOnDay(records.busy, d, zoneOnDay(records.items, d, deviceZone())), planned)
  }

  const tripCenter = useMemo(() => centerOf(records.places), [records.places])
  const area = useTripArea(trip.name, records.loaded && !tripCenter && !offline)
  /** Where this trip, or the picked day, takes place. */
  const near = (day ? centerOf(pins.map((p) => p.place)) : undefined) ?? tripCenter ?? area

  const pickDay = (next: string) => {
    setPicked(next)
    if (next) setLastDay(next)
    setSelection(undefined)
  }

  const itemPlaces = (item: Item) =>
    [item.placeId, hasTwoPlaces(item.type) ? item.toPlaceId : ''].filter((id) => placeMap.has(id))

  const selectItem = (item: Item) => setSelection({ itemId: item.id, placeIds: itemPlaces(item), from: 'list' })

  const selectPlace = (id: string, from: Selection['from']) => {
    endCarry()
    const inOrder = (day ? [day] : days).flatMap((d) => itemsOnDay(items, d))
    const item = from === 'map' ? inOrder.find((i) => itemPlaces(i).includes(id)) : undefined
    setSelection({ itemId: item?.id, placeIds: [id], from })
    setTab(item ? 'plan' : 'places')
    if (item && !day) setLastDay(itemDays(item)[0])
  }

  /** Saved places, archived ones too: a place found again is the same place, not a second one. */
  const everyPlace = [...records.places, ...records.archivedPlaces]
  const setArchived = (id: string, archived: boolean) => placeStore.update(trip.id, id, { archived }).catch(onError)
  const savePlace = (fields: PlaceFields): string => {
    const saved = findSaved(everyPlace, fields)
    if (saved?.archived) setArchived(saved.id, false)
    if (saved) return saved.id
    const { id, saved: done } = placeStore.add(trip.id, fields)
    done.catch(onError)
    return id
  }

  /** Adds a place shared from Google Maps and returns the id it is saved under. */
  const addShared = async (sharedId: string, fields: PlaceFields): Promise<string> => {
    const saved = findSaved(everyPlace, fields)
    if (saved?.archived) setArchived(saved.id, false)
    if (!saved) await placeStore.put(trip.id, sharedId, fields)
    return saved?.id ?? sharedId
  }

  const updateItem = (id: string, changes: Partial<ItemFields>) => itemStore.update(trip.id, id, changes).catch(onError)

  const newItem = ({ date = focusDay, onAdd, ...at }: { date?: string; time?: string; place?: Place; type?: ItemType; onAdd?: () => void } = {}) =>
    setSheet({ kind: 'newItem', draft: blankItem({ date, ...at }, records.items), onAdd })
  const addItem = (fields: ItemFields, cost?: CostFields) => {
    const { id, saved } = itemStore.add(trip.id, fields)
    saved.catch(onError)
    if (cost) pricing.addForItem(id, { ...cost, status: fields.status })
    setTab('plan')
    setLastDay(fields.start.date)
    if (day) setPicked(fields.start.date)
    selectItem({ ...fields, id })
    return id
  }
  /** Puts plans on the calendar at once and offers Undo. The names are for the message. */
  /** Removes plans just added, with any price given to them since. */
  const takeBack = (ids: string[]) => {
    for (const id of ids) removeItem(trip.id, id, live.current.costs.filter((c) => c.itemId === id).map((c) => c.id)).catch(onError)
  }
  /** Puts a moved plan back, unless someone has moved it again since. */
  const moveBack = (id: string, from: Pick<Item, 'start' | 'end'>, to: { date: string; time: string }) => {
    const start = live.current.itemMap.get(id)?.start
    if (start?.date === to.date && start.time === to.time) void updateItem(id, from)
  }
  /** Moves a plan to another day at the same time of day, and offers Undo. */
  const moveToDay = (item: Item, date: string) => {
    const by = daysBetween(item.start.date, date)
    if (!by) return
    const change = moveItem(item, by, 0)
    void updateItem(item.id, change)
    onDone(`${itemTitle(item, placeMap)} moved to ${formatDay(date)}`, () => moveBack(item.id, { start: item.start, end: item.end }, change.start))
  }
  /** `alsoUndo` takes back whatever else the same tap did, such as saving the place; it is told which plans are going. */
  const addPlans = (plans: { fields: ItemFields; name: string }[], alsoUndo?: (ids: string[]) => void) => {
    const ids = plans.map(({ fields }, i) => addItem({ ...fields, sortOrder: fields.sortOrder + i }))
    const [{ fields, name }] = plans
    const when = [formatDay(fields.start.date), fields.start.time && formatTime(fields.start.time)].filter(Boolean).join(', ')
    onDone(plans.length > 1 ? `${plans.length} plans added` : `${name} added to ${when}`, () => {
      takeBack(ids)
      alsoUndo?.(ids)
    })
    return ids
  }
  /** Gives a place an id, saving it if it has none. */
  const withId = (place: Place): Place => (place.id ? place : { ...place, id: savePlace(withoutId(place)) })
  /** The plan a place makes on a day, saving the place first if needed, and how to take that saving back. */
  const planFor = (place: Place, date: string, time: string, more: Partial<ItemFields>) => {
    // A place saved by this very tap goes again with Undo, unless another plan has come to use it meanwhile.
    const fresh = !place.id && !findSaved(everyPlace, withoutId(place))
    const saved = withId(place)
    const unsave = (ids: string[]) => {
      if (!live.current.items.some((i) => !ids.includes(i.id) && (i.placeId === saved.id || i.toPlaceId === saved.id))) placeStore.remove(trip.id, saved.id).catch(onError)
    }
    return { name: saved.name, fields: { ...blankItem({ date, time, place: saved }, records.items), ...more }, unsave: fresh ? unsave : undefined }
  }
  /** Puts a place on the calendar at once, and offers Undo. */
  const schedulePlace = (place: Place, date: string, time = '', more: Partial<ItemFields> = {}) => {
    const { unsave, ...made } = planFor(place, date, time, more)
    return addPlans([made], unsave)[0]
  }

  /** The plan the carried place has become. Gone again when it is taken back, here or on another device. */
  const carried = carry?.itemId ? records.itemMap.get(carry.itemId) : undefined
  const unsaveCarried = useRef<(ids: string[]) => void>(undefined)
  /** Lets the carried place land. A hotel is there for its nights, so the hour it is dropped on says nothing. */
  const dropCarried = (date: string, time: string) => {
    if (!carry || carried || offline) return
    const { place, nights = 1, more } = carry
    const stay = place.category === 'stay'
    const { fields, unsave } = planFor(place, date, stay ? '' : time, { ...more, ...(stay && { end: { date: addDays(date, nights), time: '', tz: zoneAt(place) } }) })
    unsaveCarried.current = unsave
    setCarry({ ...carry, itemId: addItem(fields) })
  }
  /** Takes the place off the calendar again, back into the hand. */
  const liftCarried = () => {
    if (!carry?.itemId) return
    takeBack([carry.itemId])
    unsaveCarried.current?.([carry.itemId])
    setSelection(undefined)
    setCarry({ ...carry, itemId: undefined })
  }
  /** Closes the calendar: done when the place has landed, given up when it has not. */
  function endCarry() {
    if (!carry) return
    setCarry(undefined)
    if (carried) carry.onAdd?.()
    else setTab(carry.backTo)
  }

  return {
    ...records, travel, pricing, google, busyOn, trip, offline, viewer, days, day, focusDay, today, items, allItems: records.items, pins, area, near,
    status, setStatus, tab, selection, setSelection, sheet, setSheet, placing, setPlacing, dragging, setDragging,
    view: chosenView ?? (sideBySide ? '7day' : 'agenda'), setView, pickDay, selectItem, selectPlace, savePlace, addShared, updateItem,
    /** Opens a tab. A place still being carried is let go. */
    setTab: (next: Tab) => {
      endCarry()
      setTab(next)
    },
    carry, carried, dropCarried, liftCarried, endCarry,
    /** Shows earlier or later days while a place is carried, also outside the trip. */
    pageCarry: (by: 1 | -1) => setCarry((c) => c && { ...c, from: addDays(c.from, by * c.count) }),
    titleOf: (item: ItemFields) => itemTitle(item, placeMap),

    /**
     * A typed address moves the place's pin there, so that travel times follow. Without this the pin stays where the
     * place was first found, and the way there is worked out to the old spot.
     */
    moveToAddress: async (place: Place, address: string): Promise<'moved' | 'same' | 'none'> => {
      if (!address.trim()) return 'same'
      const found = await findAddress(address, near, new AbortController().signal).catch(() => undefined)
      if (!found) return 'none'
      const km = kmBetween(place, found)
      if (km < 0.05) return 'same'
      // Google's listing belongs to the old spot; from the new one it is looked up afresh by name.
      const before = { lat: place.lat, lng: place.lng, googleId: place.googleId ?? '' }
      placeStore.update(trip.id, place.id, { ...found, ...(km > 1 && { googleId: '' }) }).catch(onError)
      onDone(`${place.name || 'Place'} moved ${milesText(km)} to its new address`, () => placeStore.update(trip.id, place.id, before).catch(onError))
      return 'moved'
    },
    updatePlace: (id: string, changes: Partial<PlaceFields>) => {
      placeStore.update(trip.id, id, changes).catch(onError)
      // A place given another kind takes along the plans that had their type from it.
      const was = placeMap.get(id)?.category
      if (changes.category && was) for (const { id: itemId, type } of retyped(records.items, id, was, changes.category)) updateItem(itemId, { type })
    },
    addItem,
    /** Says what was just done, with a way to take it back. */
    onDone,
    openItem: (item: Item) => {
      selectItem(item)
      setSheet({ kind: 'item', id: item.id })
    },
    newItem,
    /** Puts a place on a day at once, as dropping it there does. */
    dropPlace: (place: Place, date: string, time = '') => schedulePlace(place, date, time),
    schedulePlace,
    addPlans,
    takeBack,
    moveBack,
    moveToDay,
    /** Takes back places that were just saved, leaving any that a plan has come to use. */
    unsavePlaces: (ids: string[]) => {
      for (const id of ids) if (!live.current.items.some((i) => i.placeId === id || i.toPlaceId === id)) placeStore.remove(trip.id, id).catch(onError)
    },
    withId,
    /** Opens the calendar to carry a place onto it. An airport or station goes to the form, which has both ends. */
    schedule: (place: Place, { date, time, endDate, more, onAdd }: { date?: string; time?: string; endDate?: string; more?: Partial<ItemFields>; onAdd?: () => void } = {}) => {
      if (place.category === 'transport') return newItem({ place: withId(place), date, time, onAdd })
      setSheet(undefined)
      setSelection(undefined)
      // A plan just added is tentative, and must not land out of sight.
      setStatus('all')
      const focus = date || day || (days.includes(today) ? today : days[0])
      const nights = date && endDate && endDate > date ? daysBetween(date, endDate) : undefined
      setCarry({ place, ...carryDays(days, focus, sideBySide), nights, more, onAdd, backTo: carry?.backTo ?? tab })
      setTab('plan')
    },
    /** Opens the box that takes a link, a confirmation or a few words. */
    openAdd: (at: { date?: string; time?: string; text?: string; onAdd?: () => void } = {}) => setSheet({ kind: 'add', ...at }),
    /** What the header's "new" button makes: a cost beside the costs, otherwise a plan. */
    addNew: tab === 'costs' ? { label: 'New cost', open: () => setSheet({ kind: 'newCost' }) } : { label: 'Add to the plan', open: () => setSheet({ kind: 'add', date: day || undefined }) },
    home,
    /** Sets where the trip starts and ends, or forgets it. */
    setHome: (fields: HomeFields | null) => (fields ? homeStore.put(trip.id, HOME_ID, fields) : homeStore.remove(trip.id, HOME_ID)).catch(onError),
    openTravel: ({ item, from, to }: Leg) => setSheet({ kind: 'travel', itemId: item.id, fromId: from.id, toId: to.id }),
    /** Replaces what the assistant keeps for this trip. */
    saveMemory: (memory: AssistantMemory) => assistantStore.put(trip.id, 'memory', memory).catch(onError),
    /** Saves one chat with the assistant. */
    saveSession: (id: string, session: AssistantMemory) => assistantStore.put(trip.id, id, session).catch(onError),
    /** Remembers a mode or typed minutes for one way, and nothing else about the plan. */
    chooseTravel: ({ item, from, to }: Leg, choice: TravelChoice) =>
      itemStore.updateEntry(trip.id, item.id, `travel.${pairKey(from, to)}`, choice).catch(onError),
    /** Carries a drive onto the clock, or with no time back among the plans without one. */
    placeDrive: (leg: Leg, time: string) => {
      const key = `travel.${pairKey(leg.from, leg.to)}`
      const before = leg.item.travel?.[pairKey(leg.from, leg.to)]?.time ?? null
      if ((time || null) === before) return
      const set = (value: string | null) => itemStore.updateEntry(trip.id, leg.item.id, key, { time: value }).catch(onError)
      void set(time || null)
      onDone('Drive moved', () => set(before))
    },
    toggleStatus: (item: Item) => updateItem(item.id, { status: item.status === 'locked' ? 'tentative' : 'locked' }),
    move: (item: Item, step: 1 | -1) => {
      const changes = reorder(itemsOnDay(records.items, item.start.date), item.id, step)
      if (changes.length) updateOrder(trip.id, changes).catch(onError)
    },
    removeItem: (item: Item) =>
      onRemove({ id: item.id, label: itemTitle(item, placeMap), removed: true, commit: () => removeItem(trip.id, item.id, records.costs.filter((c) => c.itemId === item.id).map((c) => c.id)) }),
    /** Takes a place off the lists without deleting it, or brings it back. Its plans stay as they are. */
    archivePlace: (place: Place, archived = true) => {
      setArchived(place.id, archived)
      if (archived) onDone(`${place.name || 'Place'} archived`, () => setArchived(place.id, false))
    },
    removePlace: (place: Place) =>
      onRemove({ id: place.id, label: place.name || 'place', commit: () => placeStore.remove(trip.id, place.id) }),
  }
}

export type Planner = ReturnType<typeof usePlanner>
