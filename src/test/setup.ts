import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

if (typeof window.matchMedia !== 'function') {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })
}

// O jsdom não rola a página (o `scrollTo` dele só avisa "not implemented"):
// a troca de tela volta para o topo, então aqui vira um no-op que os testes
// podem espionar.
window.scrollTo = (() => undefined) as typeof window.scrollTo

afterEach(() => {
  cleanup()
})
