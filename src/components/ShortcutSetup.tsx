import { useState } from 'react'
import { makeShortcutKey, shortcutAddress } from '../data/worker'
import { Labeled } from './Fields'
import { Sheet } from './Sheet'

/** What the "Save to Trips" iPhone shortcut needs to know. */
export function ShortcutSetup({ onClose }: { onClose: () => void }) {
  const [key, setKey] = useState('')
  const [message, setMessage] = useState('')
  const make = () => {
    setMessage('')
    makeShortcutKey()
      .then(setKey)
      .catch(() => setMessage('The key was not made. Check that the Worker is up to date and has its database.'))
  }
  return (
    <Sheet title="Save to Trips shortcut" closeLabel="Done" onClose={onClose}>
      <div className="space-y-4">
        <CopyField label="Address" value={shortcutAddress} />
        {key && <CopyField label="Your key (private, shown once)" value={key} />}
        {!key && <button className="btn btn-primary w-full" onClick={make}>Make a key (replaces your old one)</button>}
        <p role="alert" className="text-danger">{message}</p>
      </div>
    </Sheet>
  )
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex items-end gap-2">
      <div className="min-w-0 flex-1">
        <Labeled label={label}>
          <input className="field" readOnly value={value} onFocus={(e) => e.target.select()} />
        </Labeled>
      </div>
      <button className="btn btn-quiet px-3" onClick={() => navigator.clipboard.writeText(value).then(() => setCopied(true), () => undefined)}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}
