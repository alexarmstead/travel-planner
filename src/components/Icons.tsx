const paths = {
  back: 'M15 5l-7 7 7 7',
  plus: 'M12 5v14M5 12h14',
  clear: 'M6 6l12 12M18 6L6 18',
  edit: 'M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
}

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${name === 'edit' ? 'size-4' : 'size-6'}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={paths[name]} />
    </svg>
  )
}

/** Closed and solid when locked in, open and hollow when tentative. */
export function LockIcon({ locked, className = 'size-5' }: { locked: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" aria-hidden>
      <path d={locked ? 'M8 11V7.5a4 4 0 0 1 8 0V11' : 'M8 11V6.5a4 4 0 0 1 7.6-1.7'} />
      <rect x="5" y="11" width="14" height="10" rx="2" fill={locked ? 'currentColor' : 'none'} />
    </svg>
  )
}
