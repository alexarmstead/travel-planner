import { LngLat, Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource, type PaddingOptions } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Pin } from '../../lib/pins'
import type { Result } from '../../lib/results'
import type { LatLng, Place, PlaceFields } from '../../lib/types'

setWorkerUrl(workerUrl)

export const styleFor = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? 'dark' : 'positron'}`

export function createMap(container: HTMLElement, dark: boolean): MapLibreMap {
  const map = new MapLibreMap({
    container,
    style: styleFor(dark),
    center: [0, 20],
    zoom: 1,
    minZoom: -1,
    // By default a tall phone screen cannot zoom out far enough to show a trip across an ocean.
    transformConstrain: ({ lng, lat }, zoom) => ({
      center: new LngLat(lng, Math.min(80, Math.max(-80, lat))),
      zoom: Math.min(20, Math.max(-1, zoom ?? 0)),
    }),
    dragRotate: false,
    pitchWithRotate: false,
    attributionControl: { compact: false },
  })
  map.touchZoomRotate.disableRotation()
  if (matchMedia('(pointer: fine)').matches) map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
  // Without a connection the tiles fail one by one; the pins still work.
  map.on('error', () => undefined)
  return map
}

const LINES = 'flights'

/** Draws flight lines, and again whenever a new style wipes the map. */
export function setLines(map: MapLibreMap, lines: [number, number][][], dark: boolean) {
  const draw = () => {
    const data = {
      type: 'Feature' as const,
      properties: {},
      geometry: { type: 'MultiLineString' as const, coordinates: lines },
    }
    const source = map.getSource<GeoJSONSource>(LINES)
    if (source) return void source.setData(data)
    map.addSource(LINES, { type: 'geojson', data })
    map.addLayer({
      id: LINES,
      type: 'line',
      source: LINES,
      paint: { 'line-color': dark ? '#a8ac9c' : '#3f4d20', 'line-width': 2, 'line-dasharray': [2, 2] },
    })
  }
  if (map.isStyleLoaded()) draw()
  map.on('style.load', draw)
  return () => void map.off('style.load', draw)
}

export function fitTo(map: MapLibreMap, places: LatLng[], padding: PaddingOptions, maxZoom: number) {
  const [lngs, lats] = [places.map((p) => p.lng), places.map((p) => p.lat)]
  map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding, maxZoom, duration: 600 })
}

interface PinLook {
  text: string
  label: string
  kind: 'stop' | 'hollow' | 'result'
  selected: boolean
}

function addPin(map: MapLibreMap, place: PlaceFields, { text, label, kind, selected }: PinLook, onPick: () => void): Marker {
  const element = document.createElement('button')
  element.className = 'pin'
  element.dataset.cat = place.category
  element.dataset.kind = kind
  if (selected) element.dataset.selected = ''
  element.appendChild(document.createElement('span')).textContent = text
  element.addEventListener('click', (e) => {
    e.stopPropagation()
    onPick()
  })
  const marker = new Marker({ element }).setLngLat([place.lng, place.lat]).addTo(map)
  element.setAttribute('aria-label', label)
  return marker
}

const removeAll = (markers: Marker[]) => () => markers.forEach((m) => m.remove())

/** Replaces every pin; returns how to take them off again. Later pins sit on top, so stop 1 goes last. */
export function drawPins(map: MapLibreMap, pins: Pin[], hollow: Place[], selected: string[], onPick: (id: string) => void) {
  const add = (place: Place, kind: PinLook['kind'], text: string) =>
    addPin(map, place, { kind, text, label: text ? `${text}. ${place.name}` : place.name, selected: selected.includes(place.id) }, () => onPick(place.id))
  return removeAll([
    ...hollow.map((p) => add(p, 'hollow', '')),
    ...[...pins].reverse().map((p) => add(p.place, 'stop', String(p.number))),
  ])
}

export const drawResults = (map: MapLibreMap, results: Result[], picked: string | undefined, onPick: (letter: string) => void) =>
  removeAll(
    [...results].reverse().map(({ letter, place }) =>
      addPin(map, place, { kind: 'result', text: letter, label: `Result ${letter}. ${place.name}`, selected: picked === letter }, () => onPick(letter)),
    ),
  )
