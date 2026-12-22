export const parseNames = (text: string) =>
  text.split(',').map((name) => name.trim()).filter(Boolean)

/** Lowercased, because Google sends lowercase emails and the security rules compare exactly. */
export function parseEmail(text: string): string | null {
  const email = text.trim().toLowerCase()
  return /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email) ? email : null
}
