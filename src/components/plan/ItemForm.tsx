import type { ReactNode } from 'react'
import { hasTwoPlaces } from '../../lib/items'
import { TextField } from '../Fields'
import { Fold } from '../place/Fold'
import { Certain, KeyFields, Length, PlaceFieldsOf, RestFields, TitleField, TypeField, type PartProps } from './itemParts'
import { WhenFields } from './WhenFields'

/** Every field of a new plan, what it cannot do without first. The price fields work on a record of their own. */
export function ItemForm({ children, ...part }: PartProps & { children: ReactNode }) {
  const { plan, item, save } = part
  const two = hasTwoPlaces(item.type)
  return (
    <div className="space-y-4">
      <TypeField {...part} />
      {!two && <TitleField {...part} />}
      {item.type !== 'note' && <PlaceFieldsOf {...part} />}
      <WhenFields item={item} offline={plan.offline} save={save} />
      <Length item={item} />
      <KeyFields {...part} />
      <Certain {...part} />
      <TextField label="Notes" multiline rows={2} value={item.notes} disabled={plan.offline} onSave={(notes) => save({ notes })} />
      {item.type !== 'note' && children}
      <div className="border-b border-line">
        <Fold title="More details">
          <div className="space-y-4">
            {two && <TitleField {...part} />}
            {item.type === 'note' && <PlaceFieldsOf {...part} />}
            <RestFields {...part} />
          </div>
        </Fold>
      </div>
    </div>
  )
}
