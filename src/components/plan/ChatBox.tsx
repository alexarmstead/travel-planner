import { useLayoutEffect, useRef, type FormEvent, type KeyboardEvent } from 'react'
import { useMedia } from '../../hooks/useMedia'
import { Icon } from '../Icons'

interface Props {
  text: string
  onText: (text: string) => void
  onSend: () => void
  onStop: () => void
  busy: boolean
  offline: boolean
}

/** Where messages are written. It grows with the text, up to about four lines. */
export function ChatBox({ text, onText, onSend, onStop, busy, offline }: Props) {
  const box = useRef<HTMLTextAreaElement>(null)
  /** With a real keyboard, Enter sends and Shift+Enter starts a line. On a phone, Enter starts a line. */
  const keyboard = useMedia('(hover: hover) and (pointer: fine)')
  useLayoutEffect(() => {
    const { style } = box.current!
    style.height = text ? '0' : ''
    if (text) style.height = `${box.current!.scrollHeight + 2}px`
  }, [text, busy])
  const ready = !busy && !offline && text.trim() !== ''
  const send = (e: FormEvent | KeyboardEvent) => {
    e.preventDefault()
    if (ready) onSend()
  }
  return (
    <form className="chat-box flex shrink-0 items-end gap-2 px-3 pt-1.5" onSubmit={send}>
      <textarea
        ref={box}
        rows={1}
        className="field max-h-28 min-h-11 flex-1 resize-none rounded-3xl px-4 leading-6 -outline-offset-1"
        aria-label="Message"
        placeholder={offline ? 'Offline' : 'Ask, or change the plan'}
        maxLength={500}
        value={text}
        disabled={offline}
        onChange={(e) => onText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && keyboard && !e.nativeEvent.isComposing) send(e)
        }}
      />
      {busy ? (
        // Keys keep one from turning into the other under the same tap.
        <button key="stop" type="button" className="btn btn-quiet shrink-0 rounded-full border border-line px-3" onClick={onStop}>Stop</button>
      ) : (
        <button key="send" className="btn btn-primary size-11 shrink-0 rounded-full px-0" aria-label="Send" disabled={!ready}><Icon name="send" /></button>
      )}
    </form>
  )
}
