import type { Planner } from '../../hooks/usePlanner'
import { choiceFor, isHome, parseOwnMinutes, travelText, type Leg } from '../../lib/travel'
import { SelectField, TextField, TimeField } from '../Fields'
import { Sheet } from '../Sheet'

export function TravelSheet({ plan, leg, onClose }: { plan: Planner; leg: Leg; onClose: () => void }) {
  const { mode, own, route } = plan.travel.timeOf(leg)
  return (
    <Sheet title="Travel time" closeLabel="Done" onClose={onClose}>
      <div className="space-y-4">
        <p className="break-words">{leg.from.name} to {leg.to.name}</p>
        {route && <p className="text-muted">{travelText(mode, null, route)}</p>}
        <SelectField
          label="Travel by"
          value={mode}
          options={[['drive', 'Driving'], ['walk', 'Walking']]}
          disabled={plan.offline}
          onSave={(next) => plan.chooseTravel(leg, { mode: next })}
        />
        <TextField
          label="Your own time (minutes)"
          inputMode="numeric"
          value={own ? String(own) : ''}
          disabled={plan.offline}
          onSave={(text) => {
            const minutes = parseOwnMinutes(text)
            if (minutes !== undefined) plan.chooseTravel(leg, { minutes })
          }}
        />
        {/* The drives that have a stretch of the clock to themselves: from home, back to it, and to the hotel. */}
        {(isHome(leg.from) || isHome(leg.to) || leg.item.type === 'stay') && (
          <TimeField label="Leave at (blank to fit the plans)" value={choiceFor(leg).time ?? ''} disabled={plan.offline} onSave={(time) => plan.placeDrive(leg, time)} />
        )}
      </div>
    </Sheet>
  )
}
