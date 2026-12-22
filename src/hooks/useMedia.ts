import { useCallback, useSyncExternalStore } from 'react'

export function useMedia(query: string) {
  const subscribe = useCallback(
    (notify: () => void) => {
      const media = matchMedia(query)
      media.addEventListener('change', notify)
      return () => media.removeEventListener('change', notify)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches)
}

/** Calendar beside map: the open iPhone Duo, any phone on its side, and computers. */
export const SIDE_BY_SIDE = '(min-width: 40rem), (min-width: 35rem) and (max-height: 30rem)'
