import type { RefObject } from 'react'
import type { PlaceFinder } from '../../hooks/usePlaceFinder'
import { Icon } from '../Icons'

interface Props {
  finder: PlaceFinder
  offline: boolean
  input: RefObject<HTMLInputElement | null>
}

export function SearchBox({ finder, offline, input }: Props) {
  const close = () => {
    finder.close()
    input.current?.blur()
  }
  return (
    <form
      role="search"
      className="flex h-11 min-w-0 flex-1 items-center rounded-full border border-line bg-surface pl-3 focus-within:border-accent"
      onSubmit={(e) => {
        e.preventDefault()
        input.current?.blur()
      }}
    >
      <Icon name="search" />
      <input
        ref={input}
        type="search"
        className="h-full min-w-0 flex-1 appearance-none bg-transparent px-2 text-base outline-none [&::-webkit-search-cancel-button]:hidden"
        placeholder="Search or paste a link"
        aria-label="Search places"
        autoComplete="off"
        autoCorrect="off"
        enterKeyHint="search"
        value={finder.text}
        disabled={offline}
        onFocus={finder.focus}
        onBlur={finder.blur}
        onChange={(e) => finder.change(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && close()}
      />
      {finder.text && (
        <button type="button" className="grid size-11 shrink-0 place-items-center" aria-label="Clear search" onClick={close}>
          <Icon name="clear" />
        </button>
      )}
    </form>
  )
}
