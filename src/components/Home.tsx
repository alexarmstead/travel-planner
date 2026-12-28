import { useCallback, useEffect, useState } from 'react'
import { deleteTrip } from '../data/trips'
import { useDelayedDelete } from '../hooks/useDelayedDelete'
import { useOffline } from '../hooks/useOffline'
import { tripHref, useRoute } from '../hooks/useRoute'
import { useTrips } from '../hooks/useTrips'
import { todayIso } from '../lib/dates'
import { JoinTrip } from './JoinTrip'
import { Notice, NoticeStack, UpdateNotice } from './Notices'
import { TripList } from './TripList'
import { TripPage } from './TripPage'

const DONE_MS = 7000

export function Home({ email }: { email: string }) {
  const route = useRoute()
  const [attempt, setAttempt] = useState(0)
  const { snapshot, error } = useTrips(email, attempt)
  const offline = useOffline(snapshot?.fromCache ?? true)
  const [failure, setFailure] = useState('')
  const [done, setDone] = useState<{ text: string; undo: () => void }>()
  const onDone = useCallback((text: string, undo: () => void) => setDone({ text, undo }), [])
  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => setDone(undefined), DONE_MS)
    return () => clearTimeout(timer)
  }, [done])
  const onError = useCallback(() => setFailure('That change was not saved.'), [])
  const { pending, remove, undo } = useDelayedDelete(onError)

  // Losing a trip's records can come before the trip list hears of it, so ask for the list again.
  const [lost, setLost] = useState(false)
  const onLost = useCallback(() => {
    setLost(true)
    setAttempt((n) => n + 1)
  }, [])
  const openId = route.page === 'trip' ? route.id : ''
  useEffect(() => setLost(false), [openId])

  // An empty cache says nothing about the server, so keep waiting for its answer.
  const loaded = snapshot && (snapshot.trips.length > 0 || !snapshot.fromCache)
  const trips = snapshot?.trips.filter((t) => t.id !== pending?.id) ?? []
  // Only the first screen jumps straight into a lone trip; later changes never move the user.
  const [opened, setOpened] = useState(false)
  const only = !opened && route.page === 'start' && trips.length === 1 ? trips[0].id : undefined
  useEffect(() => {
    if (!loaded || opened) return
    if (only) location.replace(tripHref(only))
    setOpened(true)
  }, [loaded, opened, only])

  const page = () => {
    if (error) return <Message>Trips could not be loaded. Close the app and open it again.</Message>
    if (!loaded) return <Message>{offline ? 'Connect to the internet to load your trips.' : ''}</Message>
    if (only) return null
    if (route.page === 'join') return <JoinTrip key={`${route.id}/${route.code}`} {...route} joined={trips.some((t) => t.id === route.id)} offline={offline} />
    if (route.page !== 'trip') return <TripList trips={trips} email={email} offline={offline} />
    const trip = trips.find((t) => t.id === openId)
    if (!trip || lost) return <Message>This trip is not available.</Message>
    const onDelete = () => {
      remove({ id: trip.id, label: trip.name || 'trip', commit: () => deleteTrip(trip.id) })
      location.hash = '#/trips'
    }
    return (
      <TripPage
        key={trip.id}
        trip={trip}
        email={email}
        offline={offline}
        onlyTrip={trip.endDate >= todayIso() && trips.filter((t) => t.endDate >= todayIso()).length === 1}
        hiddenId={pending?.id}
        onDelete={onDelete}
        onRemove={remove}
        onError={onError}
        onLost={onLost}
        onDone={onDone}
      />
    )
  }

  const planning = !error && loaded && !lost && trips.some((t) => t.id === openId)
  return (
    <div className={`${planning ? 'planning' : ''} ${offline ? 'is-offline' : ''}`}>
      {offline && (
        <div role="status" className="shrink-0 bg-line pt-[env(safe-area-inset-top)] text-center text-sm font-medium">
          <span className="block py-1">Offline</span>
        </div>
      )}
      {page()}
      <NoticeStack>
        <UpdateNotice />
        {failure && <Notice action="OK" onAction={() => setFailure('')}>{failure}</Notice>}
        {done && !pending && (
          <Notice
            action="Undo"
            onAction={() => {
              done.undo()
              setDone(undefined)
            }}
          >
            {done.text}
          </Notice>
        )}
        {pending && <Notice action="Undo" onAction={undo}>{pending.removed ? 'Removed' : 'Deleted'} {pending.label}</Notice>}
      </NoticeStack>
    </div>
  )
}

export function Message({ children }: { children: string }) {
  return (
    <main className="page">
      {children && (
        <>
          <p className="pt-16 text-muted">{children}</p>
          <a href="#/trips" className="btn btn-quiet mt-2 -ml-4">All trips</a>
        </>
      )}
    </main>
  )
}
