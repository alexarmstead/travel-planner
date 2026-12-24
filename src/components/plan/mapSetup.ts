import { LngLat, Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource, type PaddingOptions } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { homeSvg, kindSvg } from '../Icons'
import type { Pin } from '../../lib/pins'
import type { Result } from '../../lib/results'
import type { LatLng, Place, PlaceFields } from '../../lib/types'

setWorkerUrl(workerUrl)

export const styleFor = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? 'dark' : 'positron'}`

/** The map in the app's own colors: paper, sage and a gray-green sea, so the plan's pins stand out. */
const tints = {
  light: { background: '#f4f6f5', water: '#cfe0e6', waterway: '#cfe0e6', park: '#dcebd8', landcover: '#e6efe3', landuse: '#eef1f0' },
  dark: { background: '#171b14', water: '#0d1719', waterway: '#0d1719', park: '#1d2b22', landcover: '#1a2620', landuse: '#19211f' },
}
export function setLook(map: MapLibreMap, dark: boolean) {
  const tint: Record<string, string> = tints[dark ? 'dark' : 'light']
  map.setStyle(styleFor(dark), {
    diff: false,
    transformStyle: (_, style) => ({
      ...style,
      layers: style.layers.map((layer) => {
        const color = tint[layer.type === 'background' ? 'background' : (('source-layer' in layer && layer['source-layer']) || '')]
        if (!color) return layer
        if (layer.type === 'background') return { ...layer, paint: { ...layer.paint, 'background-color': color } }
        if (layer.type === 'fill') return { ...layer, paint: { ...layer.paint, 'fill-color': color } }
        return layer.type === 'line' ? { ...layer, paint: { ...layer.paint, 'line-color': color } } : layer
      }),
    }),
  })
}

export function createMap(container: HTMLElement, dark: boolean): MapLibreMap {
  const map = new MapLibreMap({
    container,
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
  setLook(map, dark)
  map.touchZoomRotate.disableRotation()
  if (matchMedia('(pointer: fine)').matches) map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
  // Without a connection the tiles fail one by one; the pins still work.
  map.on('error', () => undefined)
  return map
}

export type LineKind = 'drive' | 'walk' | 'flight'
const LINES = 'lines'
/** Roads are solid, walks dotted, flights dashed. */
const looks: Record<LineKind, { width: number; dashes?: [number, number]; cap: 'round' | 'butt' }> = {
  drive: { width: 3, cap: 'round' },
  walk: { width: 4, dashes: [0, 1.6], cap: 'round' },
  flight: { width: 2, dashes: [2, 2], cap: 'butt' },
}

/** Draws the ways between plans, and again whenever a new style wipes the map. */
export function setLines(map: MapLibreMap, lines: Record<LineKind, [number, number][][]>, dark: boolean) {
  const draw = () => {
    const data = {
      type: 'FeatureCollection' as const,
      features: (Object.keys(looks) as LineKind[]).map((kind) => ({
        type: 'Feature' as const,
        properties: { kind },
        geometry: { type: 'MultiLineString' as const, coordinates: lines[kind] },
      })),
    }
    const source = map.getSource<GeoJSONSource>(LINES)
    if (source) return void source.setData(data)
    map.addSource(LINES, { type: 'geojson', data })
    for (const [kind, { width, dashes, cap }] of Object.entries(looks)) {
      map.addLayer({
        id: `${LINES}-${kind}`,
        type: 'line',
        source: LINES,
        filter: ['==', ['get', 'kind'], kind],
        layout: { 'line-cap': cap, 'line-join': 'round' },
        paint: { 'line-color': dark ? '#b5c99a' : '#3f5233', 'line-width': width, ...(dashes && { 'line-dasharray': dashes }) },
      })
    }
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
  kind: 'stop' | 'hollow' | 'result' | 'home'
  selected: boolean
}

function addPin(map: MapLibreMap, place: PlaceFields, { text, label, kind, selected }: PinLook, onPick: () => void): Marker {
  const element = document.createElement('button')
  element.className = 'pin'
  element.dataset.cat = place.category
  element.dataset.kind = kind
  if (selected) element.dataset.selected = ''
  const face = element.appendChild(document.createElement('span'))
  if (text) face.textContent = text
  else face.innerHTML = kind === 'home' ? homeSvg : kindSvg(place.category)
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
export function drawPins(map: MapLibreMap, pins: Pin[], hollow: Place[], selected: string[], onPick: (id: string) => void, home?: { place: Place; onPick: () => void }) {
  const add = (place: Place, kind: PinLook['kind'], text: string) =>
    addPin(map, place, { kind, text, label: text ? `${text}. ${place.name}` : place.name, selected: selected.includes(place.id) }, () => onPick(place.id))
  return removeAll([
    ...(home ? [addPin(map, home.place, { kind: 'home', text: '', label: 'Home', selected: false }, home.onPick)] : []),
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
