import type { Planner } from '../../hooks/usePlanner'
import { TripDetails } from '../TripDetails'
import { EditItem, NewItem } from './ItemSheets'
import { EditPlace, NewPlace } from './PlaceSheets'

interface Props {
  plan: Planner
  email: string
  onDelete: () => void
  onError: (error: unknown) => void
}

/** Whichever detail sheet is open. */
export function Sheets({ plan, email, onDelete, onError }: Props) {
  const { sheet } = plan
  // A sheet that closes after another has opened must not close the new one.
  const onClose = () => plan.setSheet((open) => (open === sheet ? undefined : open))
  switch (sheet?.kind) {
    case 'trip':
      return <TripDetails trip={plan.trip} email={email} offline={plan.offline} onClose={onClose} onDelete={onDelete} onError={onError} />
    case 'newItem':
      return <NewItem plan={plan} start={sheet.draft} onClose={onClose} />
    case 'newPlace':
      return <NewPlace plan={plan} start={sheet.draft} onClose={onClose} />
    case 'item': {
      const item = plan.allItems.find((i) => i.id === sheet.id)
      return item && <EditItem key={item.id} plan={plan} item={item} onClose={onClose} />
    }
    case 'place': {
      const place = plan.placeMap.get(sheet.id)
      return place && <EditPlace key={place.id} plan={plan} place={place} onClose={onClose} />
    }
  }
}
