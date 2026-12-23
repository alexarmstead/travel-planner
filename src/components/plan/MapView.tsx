import { useEffect, useRef, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import type { PlaceFinder } from '../../hooks/usePlaceFinder'
import type { Planner } from '../../hooks/usePlanner'
import { useMedia } from '../../hooks/useMedia'
import { flightLines, unscheduled } from '../../lib/pins'
import { closeTogether } from '../../lib/results'
import { isHome } from '../../lib/travel'
import type { LatLng } from '../../lib/types'
import type { MapPadding } from './layout'
import { createMap, drawPins, drawResults, fitTo, setLines, setLook } from './mapSetup'

interface Props {
  plan: Planner
  finder: PlaceFinder
  /** Pixels of the map covered by the search bar and the phone's sheet. */
  padding: MapPadding
  onReady: (center: () => LatLng | undefined) => void
}

const EDGE_PX = 48
const LONG_PRESS_MS = 500

export default function MapView({ plan, finder, padding, onReady }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<MapLibreMap>()
  const [failed, setFailed] = useState(false)
  const dark = useMedia('(prefers-color-scheme: dark)')
  const latest = useRef(plan)
  latest.current = plan
  const finding = useRef(finder)
  finding.current = finder
  const pad = { top: padding.top + EDGE_PX, bottom: padding.bottom + EDGE_PX, left: EDGE_PX, right: padding.right + EDGE_PX }

  useEffect(() => {
    let created: MapLibreMap
    try {
      created = createMap(box.current!, matchMedia('(prefers-color-scheme: dark)').matches)
    } catch {
      return setFailed(true)
    }
    const offer = ({ lng, lat }: LatLng, name = '') => {
      const now = latest.current
      if (now.offline) return
      now.setPlacing(undefined)
      const at = { lat: Number(lat.toFixed(6)), lng: Number((((((lng + 180) % 360) + 360) % 360) - 180).toFixed(6)) }
      now.setSheet({ kind: 'newPlace', draft: { name, ...at, address: '', category: 'other', url: '', notes: '' } })
    }
    created.on('contextmenu', (e) => offer(e.lngLat))
    created.on('click', (e) => {
      if (latest.current.placing !== undefined) offer(e.lngLat, latest.current.placing)
    })
    // iPhones send no contextmenu event, so a still finger is timed here.
    let press = 0
    let pressed = false
    const cancel = () => clearTimeout(press)
    created.on('touchstart', (e) => {
      cancel()
      pressed = false
      if (e.points.length !== 1 || e.originalEvent.target !== created.getCanvas()) return
      press = window.setTimeout(() => {
        pressed = true
        offer(e.lngLat)
      }, LONG_PRESS_MS)
    })
    // Lifting that finger must not count as a tap outside the sheet that just opened.
    const onLift = (e: TouchEvent) => pressed && e.cancelable && e.preventDefault()
    created.getCanvas().addEventListener('touchend', onLift, { passive: false })
    for (const event of ['touchmove', 'touchend', 'touchcancel', 'movestart'] as const) created.on(event, cancel)
    // Only a map zoomed in to a town says more about where to search than the trip does.
    onReady(() => (created.getZoom() > 9 ? created.getCenter() : undefined))
    setMap(created)
    return () => {
      cancel()
      created.remove()
    }
  }, [onReady])

  const firstStyle = useRef(true)
  useEffect(() => {
    if (!map) return
    if (firstStyle.current) firstStyle.current = false
    else setLook(map, dark)
  }, [map, dark])

  const { pins, places, allItems, items, placeMap, status, selection, day } = plan
  const lines = flightLines(day ? items.filter((i) => i.start.date === day) : items, placeMap)
  const roads = plan.travel.lines
  const lineKey = JSON.stringify(lines.map((l) => [l[0], l.at(-1)]))
  useEffect(() => (map ? setLines(map, { ...roads, flight: lines }, dark) : undefined), [map, lineKey, roads, dark])

  const results = finder.active ? finder.results : []
  const isResult = (id: string) => results.some((r) => r.savedId === id)
  const hollow = status === 'all' ? unscheduled(places, allItems).filter((p) => !isResult(p.id)) : []
  const numbered = pins.filter((p) => !isResult(p.place.id))
  const { home } = plan
  const pinKey = JSON.stringify([numbered, hollow, selection?.placeIds, home])
  useEffect(() => {
    if (map) return drawPins(map, numbered, hollow, selection?.placeIds ?? [], (id) => latest.current.selectPlace(id, 'map'), home && { place: home, onPick: () => latest.current.setSheet({ kind: 'trip' }) })
  }, [map, pinKey])

  const resultKey = JSON.stringify([results.map((r) => [r.letter, r.place.lat, r.place.lng, r.place.category]), finder.picked])
  useEffect(() => {
    if (map) return drawResults(map, results, finder.picked, (letter) => finding.current.pick(letter))
  }, [map, resultKey])
  useEffect(() => {
    const target = results.find((r) => r.letter === finder.picked)
    if (!map || !results.length) return
    if (target) fitTo(map, [target.place], pad, Math.max(map.getZoom(), 14))
    else fitTo(map, closeTogether(results.map((r) => r.place)), pad, 14)
  }, [map, resultKey])

  // The map frames the day when the day or filter changes, not on every edit.
  // A day that leaves home or comes back to it shows the whole way; the trip as a whole stays on where it happens.
  const homeDay = day && home && plan.travel.legsOn(day).some((l) => isHome(l.from) || isHome(l.to))
  const shown = pins.length ? [...pins.map((p) => p.place), ...(homeDay ? [home] : [])] : day ? [] : hollow
  const fitKey = `${day} ${status} ${shown.length > 0} ${finder.active} ${Boolean(homeDay)}`
  useEffect(() => {
    if (map && shown.length && !finder.active) fitTo(map, shown, pad, 13)
  }, [map, fitKey])

  // With nothing saved yet, the map opens where the trip's name says.
  const { area } = plan
  useEffect(() => {
    if (map && area && !places.length) map.easeTo({ center: area, zoom: area.wide ? 4 : 11, offset: [-padding.right / 2, (padding.top - padding.bottom) / 2] })
  }, [map, area])

  useEffect(() => {
    const targets = selection?.placeIds.flatMap((id) => placeMap.get(id) ?? []) ?? []
    if (!map || selection?.from !== 'list' || !targets.length) return
    fitTo(map, targets, pad, Math.max(map.getZoom(), 11))
  }, [map, selection, selection?.placeIds.every((id) => placeMap.has(id))])

  return (
    <div className={`absolute inset-0 ${finder.active ? 'searching' : ''}`} style={{ '--map-bottom': `${padding.bottom}px` } as React.CSSProperties}>
      <div ref={box} className="size-full" data-testid="map" />
      {failed && <p className="absolute inset-0 grid place-items-center text-muted">The map cannot be shown on this device.</p>}
      {plan.placing !== undefined && (
        <div className="absolute left-4 z-10 mx-auto flex max-w-sm items-center justify-between rounded-xl bg-ink pl-4 text-ground" style={{ top: padding.top + 12, right: padding.right + 16 }}>
          <span>Tap the map to place the pin</span>
          <button className="btn" onClick={() => plan.setPlacing(undefined)}>Cancel</button>
        </div>
      )}
    </div>
  )
}
