import { useSyncExternalStore, type MouseEvent } from 'react'

const listeners = new Set<() => void>()
const announce = (): void => listeners.forEach((listener) => listener())
window.addEventListener('popstate', announce)

export function go(path: string): void {
  window.history.pushState(null, '', path)
  announce()
  window.scrollTo(0, 0)
}

export function usePath(): string {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => window.location.pathname,
  )
}

/** Keep ordinary link behaviour, such as opening in a new tab. */
export const follow = (path: string) => (event: MouseEvent<HTMLAnchorElement>): void => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  go(path)
}
