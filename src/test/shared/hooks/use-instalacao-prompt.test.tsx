import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useInstalacaoPrompt } from '@/shared/hooks/use-instalacao-prompt'
import {
  iniciarCapturaInstalacao,
  resetarInstalacaoParaTeste,
} from '@/shared/service/pwa/instalacao-prompt'

function dispatchBeforeInstallPrompt() {
  const evento = new Event('beforeinstallprompt', { cancelable: true })
  Object.assign(evento, {
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome: 'accepted', platform: 'android' }),
  })
  window.dispatchEvent(evento)
  return evento
}

describe('useInstalacaoPrompt', () => {
  afterEach(() => {
    resetarInstalacaoParaTeste()
  })

  it('começa sem evento e sem app instalado', () => {
    iniciarCapturaInstalacao()
    const { result } = renderHook(() => useInstalacaoPrompt())

    expect(result.current.evento).toBeNull()
    expect(result.current.appInstalado).toBe(false)
  })

  it('reage quando o beforeinstallprompt é capturado', () => {
    iniciarCapturaInstalacao()
    const { result } = renderHook(() => useInstalacaoPrompt())

    act(() => {
      dispatchBeforeInstallPrompt()
    })

    expect(result.current.evento).not.toBeNull()
  })

  it('reage ao appinstalled, limpando o evento e marcando instalado', () => {
    iniciarCapturaInstalacao()
    const { result } = renderHook(() => useInstalacaoPrompt())

    act(() => {
      dispatchBeforeInstallPrompt()
    })
    act(() => {
      window.dispatchEvent(new Event('appinstalled'))
    })

    expect(result.current.evento).toBeNull()
    expect(result.current.appInstalado).toBe(true)
  })
})
