import { useCallback, useEffect, useRef, useState } from 'react'

const UNDO_MS = 8000

export interface Deletion {
  id: string
  label: string
  /** A plan is removed from the calendar, and its place stays saved; everything else is deleted. */
  removed?: boolean
  commit: () => Promise<unknown>
}

/**
 * Hides a record at once and deletes it for real when the Undo time runs out or the screen goes away.
 * `onError` must keep its identity between renders.
 */
export function useDelayedDelete(onError: (error: unknown) => void) {
  const [pending, setPending] = useState<Deletion>()
  const current = useRef<{ deletion: Deletion; timer: number }>(undefined)

  const finish = useCallback(() => {
    if (!current.current) return
    const { deletion, timer } = current.current
    clearTimeout(timer)
    current.current = undefined
    setPending(undefined)
    deletion.commit().catch(onError)
  }, [onError])

  const remove = useCallback(
    (deletion: Deletion) => {
      finish()
      current.current = { deletion, timer: window.setTimeout(finish, UNDO_MS) }
      setPending(deletion)
    },
    [finish],
  )

  const undo = () => {
    clearTimeout(current.current?.timer)
    current.current = undefined
    setPending(undefined)
  }

  useEffect(() => {
    addEventListener('pagehide', finish)
    return () => {
      removeEventListener('pagehide', finish)
      finish()
    }
  }, [finish])

  return { pending, remove, undo }
}
