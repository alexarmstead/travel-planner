import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  closeLabel: string
  onClose: () => void
  children: ReactNode
  /** A picture across the top. The sheet then has no title bar, and its content gives the title. */
  hero?: ReactNode
  /** True while anything from Google Maps shows. Google does not allow that beside another map, so ours is hidden. */
  google?: boolean
}

export function Sheet({ title, closeLabel, onClose, children, hero, google }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  const close = () => ref.current?.close()
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      data-google={google || undefined}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && isOutside(e.nativeEvent, ref.current) && ref.current.close()}
    >
      {hero ? (
        <>
          <div className="sticky top-0 z-10 flex h-0 justify-end">
            <button className="btn mt-3 -mr-2 h-11 shrink-0 rounded-full border border-line bg-surface text-accent" onClick={close}>{closeLabel}</button>
          </div>
          {hero}
        </>
      ) : (
        <div className="sticky top-0 z-10 -mx-5 flex items-center justify-between bg-surface px-5 py-2">
          <h2 className="min-w-0 truncate font-serif text-2xl">{title}</h2>
          <button className="btn btn-quiet -mr-4 shrink-0" onClick={close}>{closeLabel}</button>
        </div>
      )}
      {children}
    </dialog>
  )
}

function isOutside({ clientX: x, clientY: y }: MouseEvent, sheet: HTMLElement) {
  const box = sheet.getBoundingClientRect()
  return x < box.left || x > box.right || y < box.top || y > box.bottom
}
