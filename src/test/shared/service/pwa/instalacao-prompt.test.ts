import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  assinarInstalacao,
  consumirInstalacao,
  iniciarCapturaInstalacao,
  obterEstadoInstalacao,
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

describe('instalacao-prompt', () => {
  afterEach(() => {
    resetarInstalacaoParaTeste()
  })

  it('sem captura iniciada, o estado começa vazio', () => {
    expect(obterEstadoInstalacao()).toEqual({ evento: null, appInstalado: false })
  })

  it('captura o beforeinstallprompt, chama preventDefault e guarda o evento', () => {
    iniciarCapturaInstalacao()

    const evento = dispatchBeforeInstallPrompt()

    expect(evento.defaultPrevented).toBe(true)
    expect(obterEstadoInstalacao().evento).toBe(evento)
    expect(obterEstadoInstalacao().appInstalado).toBe(false)
  })

  it('iniciar a captura duas vezes não duplica o listener', () => {
    iniciarCapturaInstalacao()
    iniciarCapturaInstalacao()

    const ouvinte = vi.fn()
    const cancelar = assinarInstalacao(ouvinte)

    dispatchBeforeInstallPrompt()

    expect(ouvinte).toHaveBeenCalledTimes(1)
    cancelar()
  })

  it('appinstalled limpa o evento guardado e marca como instalado', () => {
    iniciarCapturaInstalacao()
    dispatchBeforeInstallPrompt()

    window.dispatchEvent(new Event('appinstalled'))

    expect(obterEstadoInstalacao()).toEqual({ evento: null, appInstalado: true })
  })

  it('notifica quem assinou quando o estado muda', () => {
    iniciarCapturaInstalacao()
    const ouvinte = vi.fn()
    const cancelar = assinarInstalacao(ouvinte)

    dispatchBeforeInstallPrompt()
    window.dispatchEvent(new Event('appinstalled'))

    expect(ouvinte).toHaveBeenCalledTimes(2)
    cancelar()
  })

  it('depois de cancelar a assinatura, não notifica mais', () => {
    iniciarCapturaInstalacao()
    const ouvinte = vi.fn()
    const cancelar = assinarInstalacao(ouvinte)
    cancelar()

    dispatchBeforeInstallPrompt()

    expect(ouvinte).not.toHaveBeenCalled()
  })

  it('consumirInstalacao limpa o evento guardado e notifica quem assinou', () => {
    iniciarCapturaInstalacao()
    dispatchBeforeInstallPrompt()

    const ouvinte = vi.fn()
    const cancelar = assinarInstalacao(ouvinte)

    consumirInstalacao()

    expect(obterEstadoInstalacao().evento).toBeNull()
    expect(ouvinte).toHaveBeenCalledTimes(1)
    cancelar()
  })

  it('consumirInstalacao sem evento guardado não notifica à toa', () => {
    iniciarCapturaInstalacao()
    const ouvinte = vi.fn()
    const cancelar = assinarInstalacao(ouvinte)

    consumirInstalacao()

    expect(ouvinte).not.toHaveBeenCalled()
    cancelar()
  })
})
