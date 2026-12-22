import { useCallback, useEffect, useRef, useState } from 'react'

const DELAY_MS = 400

/**
 * Text being typed stays local and saves shortly after a pause, on blur, and when
 * the field or page goes away. Changes from other devices show unless typing is under way.
 */
export function useAutosave(saved: string, save: (value: string) => void) {
  const [draft, setDraft] = useState<string>()
  const unsaved = useRef<string>(undefined)
  const timer = useRef(0)
  const latestSave = useRef(save)
  latestSave.current = save

  const flush = useCallback(() => {
    clearTimeout(timer.current)
    if (unsaved.current === undefined) return
    const value = unsaved.current
    unsaved.current = undefined
    latestSave.current(value)
  }, [])

  useEffect(() => {
    addEventListener('pagehide', flush)
    return () => {
      removeEventListener('pagehide', flush)
      flush()
    }
  }, [flush])

  return {
    value: draft ?? saved,
    onChange: (value: string) => {
      setDraft(value)
      unsaved.current = value
      clearTimeout(timer.current)
      timer.current = window.setTimeout(flush, DELAY_MS)
    },
    onBlur: () => {
      flush()
      setDraft(undefined)
    },
  }
}
