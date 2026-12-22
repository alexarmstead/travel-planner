import type { ReactNode } from 'react'
import { useAutosave } from '../hooks/useAutosave'
import { isTripDate } from '../lib/dates'

interface Props {
  label: string
  value: string
  disabled: boolean
  onSave: (value: string) => void
}

export function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-sm text-muted">{label}</span>
      {children}
    </label>
  )
}

export function TextField({ label, value, disabled, onSave, multiline, rows = 5, inputMode }: Props & { multiline?: boolean; rows?: number; inputMode?: 'decimal' | 'numeric' }) {
  const { onChange, ...input } = useAutosave(value, onSave)
  const props = {
    ...input,
    disabled,
    className: 'field',
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  }
  return (
    <Labeled label={label}>
      {multiline ? <textarea rows={rows} {...props} className="field min-h-17 resize-none field-sizing-content" /> : <input type="text" inputMode={inputMode} autoComplete="off" {...props} />}
    </Labeled>
  )
}

export function DateField({ label, value, disabled, onSave, min, clearable }: Props & { min?: string; clearable?: boolean }) {
  const { onChange, ...input } = useAutosave(value, (next) => {
    if (!next && clearable) onSave('')
    else if (isTripDate(next) && (!min || next >= min)) onSave(next)
  })
  return (
    <Labeled label={label}>
      <input
        type="date"
        className="field"
        disabled={disabled}
        min={min}
        {...input}
        onChange={(e) => onChange(e.target.value)}
      />
    </Labeled>
  )
}

export function TimeField({ label, value, disabled, onSave }: Props) {
  const { onChange, ...input } = useAutosave(value, onSave)
  return (
    <Labeled label={label}>
      <input type="time" className="field" disabled={disabled} {...input} onChange={(e) => onChange(e.target.value)} />
    </Labeled>
  )
}

export function SelectField<T extends string>({ label, value, options, disabled, onSave }: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  disabled: boolean
  onSave: (value: T) => void
}) {
  return (
    <Labeled label={label}>
      <select className="field select" value={value} disabled={disabled} onChange={(e) => onSave(e.target.value as T)}>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </Labeled>
  )
}

/** Saves the field still being typed in. Tapping a button on an iPhone does not take focus from it. */
export const finishTyping = () => (document.activeElement as HTMLElement | null)?.blur()
