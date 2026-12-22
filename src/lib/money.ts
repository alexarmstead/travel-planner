const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const exact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

/** "$1,234" or "$1,234.50". Cents show only when there are some. */
export function formatMoney(cents: number): string {
  const rounded = Math.round(cents)
  return (rounded % 100 ? exact : whole).format(rounded / 100)
}

/** For the price field: no dollar sign or commas. */
export const moneyInput = (cents: number | null) => (cents === null ? '' : (cents / 100).toFixed(cents % 100 ? 2 : 0))

/** Whole cents, null for an emptied field, undefined for anything that is not a price. */
export function parseMoney(text: string): number | null | undefined {
  const plain = text.replace(/[$,\s]/g, '')
  if (!plain) return null
  const match = plain.match(/^(\d{0,8})(?:\.(\d{0,2}))?$/)
  if (!match || !(match[1] || match[2])) return undefined
  return Number(match[1] || 0) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}
