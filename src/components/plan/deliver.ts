/** Hands a file to the person: the share sheet on a phone, a download on a computer. */
export function deliver(name: string, type: string, content: string) {
  const file = new File([content], name, { type })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    return void navigator.share({ files: [file] }).catch(() => undefined)
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

export const fileName = (tripName: string, ending: string) => `${tripName.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'Trip'}.${ending}`
