import { LngLat, Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Pin } from '../../lib/pins'
import type { Place } from '../../lib/types'

setWorkerUrl(workerUrl)

export const styleFor = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? 'dark' : 'liberty'}`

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
      paint: { 'line-color': dark ? '#b4c0ca' : '#55606b', 'line-width': 2, 'line-dasharray': [2, 2] },
    })
  }
  if (map.isStyleLoaded()) draw()
  map.on('style.load', draw)
  return () => void map.off('style.load', draw)
}

/** Replaces every pin; returns how to take them off again. */
export function drawPins(map: MapLibreMap, pins: Pin[], hollow: Place[], selected: string[], onPick: (id: string) => void) {
  const add = (place: Place, number?: number) => {
    const element = document.createElement('button')
    element.className = 'pin'
    element.dataset.cat = place.category
    if (number === undefined) element.dataset.hollow = ''
    if (selected.includes(place.id)) element.dataset.selected = ''
    const face = element.appendChild(document.createElement('span'))
    face.textContent = number === undefined ? '' : String(number)
    element.addEventListener('click', (e) => {
      e.stopPropagation()
      onPick(place.id)
    })
    const marker = new Marker({ element }).setLngLat([place.lng, place.lat]).addTo(map)
    element.setAttribute('aria-label', number === undefined ? place.name : `${number}. ${place.name}`)
    return marker
  }
  // Later markers sit on top, so stop 1 goes last.
  const markers = [...hollow.map((p) => add(p)), ...[...pins].reverse().map((p) => add(p.place, p.number))]
  return () => markers.forEach((m) => m.remove())
}
