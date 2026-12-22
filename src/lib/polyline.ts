/** Reads an encoded polyline into [lng, lat] points. */
export function decodeLine(text: string): [number, number][] {
  const points: [number, number][] = []
  let [at, lat, lng] = [0, 0, 0]
  const next = () => {
    let [value, shift, chunk] = [0, 0, 0]
    do {
      chunk = text.charCodeAt(at++) - 63
      value |= (chunk & 31) << shift
      shift += 5
    } while (chunk >= 32)
    return value & 1 ? ~(value >> 1) : value >> 1
  }
  while (at < text.length) {
    lat += next()
    lng += next()
    points.push([lng / 1e5, lat / 1e5])
  }
  return points
}
