import { useEffect, useRef, useState } from 'react'
import { joinTrip } from '../data/trips'
import { tripHref } from '../hooks/useRoute'
import { Message } from './Home'

/** Where a trip's link leads: joins the trip once, then opens it. Someone already on the trip goes straight there. */
export function JoinTrip({ id, code, joined, offline }: { id: string; code: string; joined: boolean; offline: boolean }) {
  const [refused, setRefused] = useState('')
  const asked = useRef(false)
  useEffect(() => {
    if (joined) return location.replace(tripHref(id))
    if (offline || asked.current) return
    asked.current = true
    joinTrip(id, code).catch((error) => setRefused(error?.code === 'permission-denied' ? 'This link no longer works. Ask for a new one.' : 'The trip did not open. Open the link again.'))
  }, [id, code, joined, offline])
  if (refused) return <Message>{refused}</Message>
  return <Message>{offline ? 'Connect to the internet to open this trip.' : 'Opening the trip…'}</Message>
}
