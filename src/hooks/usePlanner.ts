import { useMemo, useState } from 'react'
import { items as itemStore, places as placeStore, updateOrder } from '../data/records'
import type { Trip } from '../data/trips'
import { todayIso } from '../lib/dates'
import type { View } from '../lib/grid'
import { blankItem } from '../lib/draft'
import { hasTwoPlaces, itemDays, itemsOnDay, itemTitle, matchesStatus, planDays, reorder } from '../lib/items'
import { centerOf } from '../lib/near'
import { findSaved } from '../lib/photon'
import { numberedPins } from '../lib/pins'
import type { Item, ItemFields, Place, PlaceFields, StatusFilter } from '../lib/types'
import type { Deletion } from './useDelayedDelete'
import { useMedia } from './useMedia'
import { useRecords } from './useRecords'
import { useTripArea } from './useTripArea'

export type OpenSheet =
  | { kind: 'trip' }
  | { kind: 'item' | 'place'; id: string }
  | { kind: 'newItem'; draft: ItemFields }
  | { kind: 'newPlace'; draft: PlaceFields }

/** What is highlighted. `from` says where it was picked, so the other side can move to it. */
export interface Selection {
  itemId?: string
  placeIds: string[]
  from: 'map' | 'list'
}

interface Options {
  trip: Trip
  offline: boolean
  hiddenId?: string
  onError: (error: unknown) => void
  onLost: () => void
  onRemove: (deletion: Deletion) => void
}

/** Everything the calendar, the map and the sheets share for one trip. */
export function usePlanner({ trip, offline, hiddenId, onError, onLost, onRemove }: Options) {
  const records = useRecords(trip.id, hiddenId, onLost)
  const { placeMap } = records
  const days = useMemo(() => planDays(trip.startDate, trip.endDate, records.items), [trip, records.items])
  const today = todayIso()
  const isComputer = useMedia('(min-width: 64rem)')

  const [picked, setPicked] = useState(today >= trip.startDate && today <= trip.endDate ? today : '')
  const [lastDay, setLastDay] = useState(picked || trip.startDate)
  const [chosenView, setView] = useState<View>()
  const [status, setStatus] = useState<StatusFilter>('all')
  const [tab, setTab] = useState<'plan' | 'places'>('plan')
  const [selection, setSelection] = useState<Selection>()
  const [sheet, setSheet] = useState<OpenSheet>()
  const [placing, setPlacing] = useState<string>()

  /** The picked day, or empty for the whole trip. */
  const day = days.includes(picked) ? picked : ''
  const focusDay = day || (days.includes(lastDay) ? lastDay : days[0])
  const items = useMemo(() => records.items.filter((i) => matchesStatus(i, status)), [records.items, status])
  const pins = useMemo(() => numberedPins(items, day ? [day] : days, placeMap), [items, day, days, placeMap])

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
    const inOrder = (day ? [day] : days).flatMap((d) => itemsOnDay(items, d))
    const item = from === 'map' ? inOrder.find((i) => itemPlaces(i).includes(id)) : undefined
    setSelection({ itemId: item?.id, placeIds: [id], from })
    setTab(item ? 'plan' : 'places')
    if (item && !day) setLastDay(itemDays(item)[0])
  }

  const savePlace = (fields: PlaceFields): string => {
    const saved = findSaved(records.places, fields)
    if (saved) return saved.id
    const { id, saved: done } = placeStore.add(trip.id, fields)
    done.catch(onError)
    return id
  }

  /** Adds a place shared from Google Maps and returns the id it is saved under. */
  const addShared = async (sharedId: string, fields: PlaceFields): Promise<string> => {
    const saved = findSaved(records.places, fields)
    if (!saved) await placeStore.put(trip.id, sharedId, fields)
    return saved?.id ?? sharedId
  }

  const updateItem = (id: string, changes: Partial<ItemFields>) => itemStore.update(trip.id, id, changes).catch(onError)

  return {
    ...records, trip, offline, days, day, focusDay, today, items, allItems: records.items, pins, area, near,
    status, setStatus, tab, setTab, selection, setSelection, sheet, setSheet, placing, setPlacing,
    view: chosenView ?? (isComputer ? 'week' : 'agenda'), setView, pickDay, selectItem, selectPlace, savePlace, addShared, updateItem,
    titleOf: (item: ItemFields) => itemTitle(item, placeMap),

    updatePlace: (id: string, changes: Partial<PlaceFields>) => placeStore.update(trip.id, id, changes).catch(onError),
    addItem: (fields: ItemFields) => {
      const { id, saved } = itemStore.add(trip.id, fields)
      saved.catch(onError)
      setTab('plan')
      setLastDay(fields.start.date)
      if (day) setPicked(fields.start.date)
      selectItem({ ...fields, id })
    },
    openItem: (item: Item) => {
      selectItem(item)
      setSheet({ kind: 'item', id: item.id })
    },
    newItem: (at: { date?: string; time?: string; place?: Place | (PlaceFields & { id: string }) } = {}) =>
      setSheet({ kind: 'newItem', draft: blankItem({ date: focusDay, ...at }, records.items) }),
    toggleStatus: (item: Item) => updateItem(item.id, { status: item.status === 'locked' ? 'tentative' : 'locked' }),
    move: (item: Item, step: 1 | -1) => {
      const changes = reorder(itemsOnDay(records.items, item.start.date), item.id, step)
      if (changes.length) updateOrder(trip.id, changes).catch(onError)
    },
    removeItem: (item: Item) =>
      onRemove({ id: item.id, label: itemTitle(item, placeMap), commit: () => itemStore.remove(trip.id, item.id) }),
    removePlace: (place: Place) =>
      onRemove({ id: place.id, label: place.name || 'place', commit: () => placeStore.remove(trip.id, place.id) }),
  }
}

export type Planner = ReturnType<typeof usePlanner>
