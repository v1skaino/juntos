import { describe, expect, it } from 'vitest'
import { detectarInstalacao } from '@/shared/utils/plataforma-instalacao'

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'

const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1'

const IPAD_MAC_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15'

const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'

const DESKTOP_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const DESKTOP_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

describe('detectarInstalacao', () => {
  it('iPhone com Safari é ios-safari', () => {
    expect(
      detectarInstalacao({ userAgent: IPHONE_SAFARI, maxTouchPoints: 5, standalone: false }),
    ).toBe('ios-safari')
  })

  it('iPhone com Chrome (CriOS) é ios-outro', () => {
    expect(
      detectarInstalacao({ userAgent: IPHONE_CHROME, maxTouchPoints: 5, standalone: false }),
    ).toBe('ios-outro')
  })

  it('iPad com UA de Mac e toque é tratado como iOS (ios-safari)', () => {
    expect(
      detectarInstalacao({ userAgent: IPAD_MAC_UA, maxTouchPoints: 5, standalone: false }),
    ).toBe('ios-safari')
  })

  it('Android com Chrome é android', () => {
    expect(
      detectarInstalacao({ userAgent: ANDROID_CHROME, maxTouchPoints: 5, standalone: false }),
    ).toBe('android')
  })

  it('desktop Mac (sem toque) é computador', () => {
    expect(
      detectarInstalacao({ userAgent: DESKTOP_MAC, maxTouchPoints: 0, standalone: false }),
    ).toBe('computador')
  })

  it('desktop Windows é computador', () => {
    expect(
      detectarInstalacao({ userAgent: DESKTOP_WINDOWS, maxTouchPoints: 0, standalone: false }),
    ).toBe('computador')
  })

  it('standalone é instalado, não importa a plataforma', () => {
    expect(
      detectarInstalacao({ userAgent: ANDROID_CHROME, maxTouchPoints: 5, standalone: true }),
    ).toBe('instalado')
    expect(
      detectarInstalacao({ userAgent: IPHONE_SAFARI, maxTouchPoints: 5, standalone: true }),
    ).toBe('instalado')
    expect(
      detectarInstalacao({ userAgent: DESKTOP_WINDOWS, maxTouchPoints: 0, standalone: true }),
    ).toBe('instalado')
  })
})
