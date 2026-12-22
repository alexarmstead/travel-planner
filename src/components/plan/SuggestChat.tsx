import { useState, type FormEvent } from 'react'

export interface ChatLine {
  role: 'user' | 'assistant'
  text: string
}

/** What was said about the proposal, and a box for saying more. */
export function SuggestChat({ lines, busy, disabled, onSend }: { lines: ChatLine[]; busy: boolean; disabled: boolean; onSend: (text: string) => void }) {
  const [text, setText] = useState('')
  const send = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() || busy) return
    onSend(text.trim())
    setText('')
  }
  return (
    <section aria-label="Feedback" className="pt-4">
      <ul className="space-y-2">
        {lines.map((line, i) => (
          <li key={i} className={`max-w-[85%] rounded-xl px-3 py-2 break-words ${line.role === 'user' ? 'ml-auto bg-accent text-on-accent' : 'border border-line'}`}>
            <span className="sr-only">{line.role === 'user' ? 'You: ' : 'Assistant: '}</span>
            {line.text}
          </li>
        ))}
        {busy && <li role="status" className="text-muted">Thinking…</li>}
      </ul>
      <form className="mt-2 flex items-end gap-2" onSubmit={send}>
        <input
          type="text"
          className="field"
          aria-label="Tell the assistant what to change"
          placeholder="Tell the assistant what to change"
          autoComplete="off"
          enterKeyHint="send"
          maxLength={500}
          value={text}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn btn-quiet px-3" disabled={disabled || busy || !text.trim()}>Send</button>
      </form>
    </section>
  )
}
