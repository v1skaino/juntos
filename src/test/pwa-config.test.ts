import { describe, expect, it } from 'vitest'
import { BRAND_COLORS } from '@/shared/config/brand/colors'
import { pwaOptions } from '../../pwa.config'

describe('pwaOptions', () => {
  it('manifest usa o nome Junto$, abre em tela cheia e fica dentro de /juntos/', () => {
    const manifest = pwaOptions.manifest

    if (!manifest) throw new Error('manifest ausente em pwaOptions')

    expect(manifest.name).toBe('Junto$')
    expect(manifest.short_name).toBe('Junto$')
    expect(manifest.display).toBe('standalone')
    expect(manifest.start_url).toBe('/juntos/')
    expect(manifest.scope).toBe('/juntos/')
    expect(manifest.lang).toBe('pt-BR')
  })

  it('manifest usa as cores da marca', () => {
    const manifest = pwaOptions.manifest

    if (!manifest) throw new Error('manifest ausente em pwaOptions')

    expect(manifest.theme_color).toBe(BRAND_COLORS.coral1)
    expect(manifest.background_color).toBe(BRAND_COLORS.fundo)
  })

  it('service worker não guarda nada do Google', () => {
    const workbox = pwaOptions.workbox

    expect(workbox?.runtimeCaching ?? []).toHaveLength(0)

    const denylist = workbox?.navigateFallbackDenylist ?? []
    expect(denylist.some((pattern) => pattern.test('https://www.googleapis.com/x'))).toBe(true)
    expect(denylist.some((pattern) => pattern.test('https://accounts.google.com/x'))).toBe(true)
  })

  it('não hijacka a navegação da página de spike em /juntos/spike/', () => {
    const workbox = pwaOptions.workbox
    const denylist = workbox?.navigateFallbackDenylist ?? []

    expect(denylist.some((pattern) => pattern.test('/juntos/spike/'))).toBe(true)
    expect(denylist.some((pattern) => pattern.test('/juntos/'))).toBe(false)
  })
})
