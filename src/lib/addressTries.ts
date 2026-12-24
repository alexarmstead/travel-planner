/**
 * Ways to ask the map for a typed address, most exact first. The map trips over what a letter carrier reads easily:
 * a place's name in front, a suite or unit, and sometimes the house number itself.
 */
export function addressTries(address: string): string[] {
  const tidy = (text: string) => text.replace(/\s+/g, ' ').replace(/\s*,(\s*,)+/g, ',').replace(/^[\s,]+|[\s,]+$/g, '')
  const whole = tidy(address)
  // "Tank Garage, 840 13th Street": what comes before the number's part is a name.
  const fromNumber = tidy(whole.replace(/^[^\d,]*,\s*/, ''))
  const noSuite = tidy(fromNumber.replace(/(?:,\s*)?\b(?:ste|suite|unit|apt|apartment|bldg|building|fl|floor|rm|room)\b\.?\s*#?\s*[\w-]+|#\s*[\w-]+/gi, ','))
  const noNumber = tidy(noSuite.replace(/^\d+[a-z]?\s+/i, ''))
  return [...new Set([whole, fromNumber, noSuite, noNumber])].filter(Boolean)
}
