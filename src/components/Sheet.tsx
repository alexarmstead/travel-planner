import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  closeLabel: string
  onClose: () => void
  children: ReactNode
}

export function Sheet({ title, closeLabel, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && isOutside(e.nativeEvent, ref.current) && ref.current.close()}
    >
      <div className="sticky top-0 z-10 -mx-5 flex items-center justify-between bg-surface px-5 py-2">
        <h2 className="min-w-0 truncate font-serif text-2xl">{title}</h2>
        <button className="btn btn-quiet -mr-4 shrink-0" onClick={() => ref.current?.close()}>
          {closeLabel}
        </button>
      </div>
      {children}
    </dialog>
  )
}

function isOutside({ clientX: x, clientY: y }: MouseEvent, sheet: HTMLElement) {
  const box = sheet.getBoundingClientRect()
  return x < box.left || x > box.right || y < box.top || y > box.bottom
}
