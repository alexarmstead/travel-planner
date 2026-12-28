export const parseNames = (text: string) =>
  text.split(',').map((name) => name.trim()).filter(Boolean)

/** Lowercased, because Google sends lowercase emails and the security rules compare exactly. */
export function parseEmail(text: string): string | null {
  const email = text.trim().toLowerCase()
  return /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email) ? email : null
}

/** A code nobody can guess, for a trip's link: 128 random bits. */
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')
