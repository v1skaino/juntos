import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

function getMediaQuery(): MediaQueryList | null {
  return typeof window === 'undefined' || typeof window.matchMedia !== 'function'
    ? null
    : window.matchMedia(QUERY)
}

function subscribe(onChange: () => void): () => void {
  const mediaQuery = getMediaQuery()

  mediaQuery?.addEventListener('change', onChange)

  return () => mediaQuery?.removeEventListener('change', onChange)
}

function getSnapshot(): boolean {
  return getMediaQuery()?.matches ?? false
}

// `true` quando a pessoa pediu "reduzir movimento" no sistema; acompanha a
// mudança da preferência com o app aberto.
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
