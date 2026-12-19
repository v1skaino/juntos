import { afterEach, describe, expect, it, vi } from 'vitest'
import { isStandaloneDisplay } from '@/shared/utils/is-standalone-display'

function setStandalone(value: { navigator?: boolean; displayMode?: boolean }): void {
  Object.defineProperty(window.navigator, 'standalone', {
    configurable: true,
    value: value.navigator,
  })
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: query === '(display-mode: standalone)' && value.displayMode === true,
        media: query,
      }) as MediaQueryList,
  )
}

describe('isStandaloneDisplay', () => {
  afterEach(() => {
    Reflect.deleteProperty(window.navigator, 'standalone')
    vi.restoreAllMocks()
  })

  it('navigator.standalone true é instalado', () => {
    setStandalone({ navigator: true })
    expect(isStandaloneDisplay()).toBe(true)
  })

  it('display-mode: standalone no matchMedia é instalado', () => {
    setStandalone({ navigator: false, displayMode: true })
    expect(isStandaloneDisplay()).toBe(true)
  })

  it('sem nenhum dos dois, não é instalado', () => {
    setStandalone({ navigator: false, displayMode: false })
    expect(isStandaloneDisplay()).toBe(false)
  })
})
