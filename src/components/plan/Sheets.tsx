import type { Planner } from '../../hooks/usePlanner'
import { TripDetails } from '../TripDetails'
import { AddSheet } from './AddSheet'
import { ArrangeSheet } from './ArrangeSheet'
import { EditCost, NewCost } from './CostSheets'
import { EditItem, NewItem } from './ItemSheets'
import { EditPlace, NewPlace } from './PlaceSheets'
import { ScheduleSheet } from './ScheduleSheet'
import { TableSheet } from './TableSheet'
import { ToBookSheet } from './ToBookSheet'
import { ShowChoice } from './Toolbar'
import { TravelSheet } from './TravelSheet'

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
      return <TripDetails show={<ShowChoice plan={plan} />} trip={plan.trip} email={email} offline={plan.offline} onClose={onClose} onDelete={onDelete} onError={onError} />
    case 'toBook':
      return <ToBookSheet plan={plan} onClose={onClose} />
    case 'arrange':
      return <ArrangeSheet plan={plan} onClose={onClose} />
    case 'add':
      return <AddSheet plan={plan} date={sheet.date} time={sheet.time} text={sheet.text} onAdd={sheet.onAdd} onClose={onClose} />
    case 'schedule':
      return <ScheduleSheet plan={plan} place={sheet.place} date={sheet.date} time={sheet.time} onAdd={sheet.onAdd} onClose={onClose} />
    case 'newItem':
      return <NewItem plan={plan} start={sheet.draft} onAdd={sheet.onAdd} onClose={onClose} />
    case 'newPlace':
      return <NewPlace plan={plan} start={sheet.draft} onClose={onClose} />
    case 'table':
      return <TableSheet plan={plan} kind={sheet.table} onClose={onClose} />
    case 'newCost':
      return <NewCost plan={plan} onClose={onClose} />
    case 'cost': {
      const cost = plan.costs.find((c) => c.id === sheet.id)
      return cost && <EditCost key={cost.id} plan={plan} cost={cost} onClose={onClose} />
    }
    case 'travel': {
      const item = plan.itemMap.get(sheet.itemId)
      const [from, to] = [plan.placeMap.get(sheet.fromId), plan.placeMap.get(sheet.toId)]
      return item && from && to && <TravelSheet plan={plan} leg={{ item, from, to, gap: null }} onClose={onClose} />
    }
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
