import type { ReactNode } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

export function Notice({ children, action, onAction }: { children: ReactNode; action: string; onAction: () => void }) {
  return (
    <div role="status" className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl bg-ink py-1 pr-1 pl-4 text-ground">
      <span className="min-w-0 break-words">{children}</span>
      <button className="btn font-semibold" onClick={onAction}>{action}</button>
    </div>
  )
}

export function NoticeStack({ children }: { children: ReactNode }) {
  return (
    <div className="notices pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md space-y-2 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      {children}
    </div>
  )
}

export function UpdateNotice() {
  const {
    needRefresh: [ready],
    updateServiceWorker,
  } = useRegisterSW({
    // A home-screen app can stay open for days, so look for a new version on each return.
    onRegisteredSW: (_url, registration) =>
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && navigator.onLine) registration?.update().catch(() => undefined)
      }),
  })
  return ready ? (
    <Notice action="Reload" onAction={() => updateServiceWorker(true)}>Update available</Notice>
  ) : null
}
