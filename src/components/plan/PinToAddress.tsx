import { useState } from 'react'

export type Located = 'moved' | 'same' | 'none'
const said = { looking: 'Finding the address…', moved: 'Pin moved to this address', same: 'The pin is there already', none: 'Address not found on the map. The pin has not moved.' }

/** A typed address and the pin on the map are two things. This puts the pin where the address is, so travel times follow. */
export function usePinToAddress(locate: ((address: string) => Promise<Located>) | undefined) {
  const [pin, setPin] = useState<keyof typeof said | ''>('')
  const find = (address: string) => {
    if (!locate) return
    setPin('looking')
    locate(address).then(setPin, () => setPin('none'))
  }
  return { pin, find }
}

export function PinToAddress({ address, disabled, pin, find }: { address: string; disabled: boolean; pin: keyof typeof said | ''; find: (address: string) => void }) {
  if (!address.trim()) return null
  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <button type="button" className="btn btn-quiet -ml-4" disabled={disabled || pin === 'looking'} onClick={() => find(address)}>Move pin to this address</button>
      <p role="status" className={`text-sm ${pin === 'none' ? 'text-danger' : 'text-muted'}`}>{pin && said[pin]}</p>
    </div>
  )
}
