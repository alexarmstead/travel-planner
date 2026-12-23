import { useEffect, useMemo, useRef, useState } from 'react'
import type { Near } from '../lib/near'
import { findWebLink } from '../lib/pageName'
import { mergeResults } from '../lib/results'
import type { Planner } from './usePlanner'
import { useSearch } from './useSearch'

const BLUR_MS = 250

/** The main search: its text, its results, and the one picked out on the map. */
export function usePlaceFinder(plan: Planner, near: () => Near | undefined) {
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const [picked, setPicked] = useState<string>()
  // Fixed when a search begins, because the results then move the map.
  const from = useRef<Near>(undefined)
  const blur = useRef(0)
  const { found, message, pinName, when } = useSearch(plan.offline ? '' : text, () => from.current)
  const results = useMemo(() => mergeResults(findWebLink(text) ? '' : text, plan.places, found), [text, plan.places, found])
  useEffect(() => setPicked(undefined), [text])
  useEffect(() => () => clearTimeout(blur.current), [])
  // Whichever way a result became a plan, the results have done their work.
  const planned = plan.allItems.length
  const before = useRef(planned)
  useEffect(() => {
    if (planned > before.current && text) {
      setText('')
      setTyping(false)
    }
    before.current = planned
  }, [planned])

  const close = () => {
    setText('')
    setTyping(false)
  }
  return {
    /** The day and time on a page, when the trip has that day. */
    when: when && plan.days.includes(when.date) ? when : undefined,
    text, typing, results, message, pinName, picked, close,
    active: text.trim() !== '' && (results.length > 0 || message !== ''),
    change: (next: string) => {
      if (!text) from.current = near()
      setText(next)
      setTyping(true)
    },
    focus: () => {
      clearTimeout(blur.current)
      setTyping(true)
    },
    // A tap on a result can end typing; the list must hold still until that tap lands.
    blur: () => {
      blur.current = window.setTimeout(() => setTyping(false), BLUR_MS)
    },
    pick: (letter: string) => {
      setPicked(letter)
      setTyping(false)
    },
  }
}

export type PlaceFinder = ReturnType<typeof usePlaceFinder>
