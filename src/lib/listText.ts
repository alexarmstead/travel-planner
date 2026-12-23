const LONGEST = 60
const MOST = 30
const BULLET = /^\s*(?:[-–—*•·▪◦]|\d{1,2}[.)]|\[[ x]?\])\s+/i
/** Words that open a line of a message, not a place's name. */
const MESSAGE = /^(?:hi|hello|dear|thanks?|your|you|we|please|see you|date|time|party|guests?|confirm\w*|reservation|booking|details|manage|view|cancel|re|fwd?)\b/i

/**
 * The names in a pasted list of places, one to a line: "Long Table", "- Mill Creek Winery", "3. Goat Rock Beach".
 * A message has sentences, links, times or labels, and is read as a booking instead.
 */
export function listLines(text: string): string[] | undefined {
  const lines = text.split(/\n/).map((line) => line.replace(BULLET, '').trim().replace(/[,;]$/, '').trim()).filter(Boolean)
  if (lines.length < 2 || lines.length > MOST) return undefined
  const isName = (line: string) =>
    line.length > 1 && line.length <= LONGEST && !/https?:\/\/|@|\d:\d\d|\d\s?[ap]m\b|[.!?:]$|:\s/i.test(line) && !MESSAGE.test(line) && line.split(/\s+/).length <= 8
  if (!lines.every(isName)) return undefined
  // The same place twice is one place.
  return [...new Map(lines.map((line) => [line.toLowerCase(), line])).values()]
}
