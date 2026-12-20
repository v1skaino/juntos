import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAjustesPage } from '@/app/protected/ajustes/hook'
import type { AppFile } from '@/shared/config/google/app-file'
import { ContasContext, type ContasContextValue } from '@/shared/contexts/contas/context'
import { useCena } from '@/shared/hooks/use-cena'
import { useInstalacaoPrompt } from '@/shared/hooks/use-instalacao-prompt'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { driveService } from '@/shared/service/drive/service'
import {
  iniciarCapturaInstalacao,
  obterEstadoInstalacao,
  resetarInstalacaoParaTeste,
  type EventoAntesInstalar,
} from '@/shared/service/pwa/instalacao-prompt'
import type { DadosContas } from '@/shared/domain/contas/types'
import { dadosVazios, umaConta } from '@/test/shared/domain/contas/dados-de-teste'

const active: AppFile = { id: 'sheet-1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
const user = { email: 'lucas@x.com', name: 'Lucas Viscaino' }
const signOut = vi.fn()

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'

const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1'

const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'

const DESKTOP_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

vi.mock('@/shared/hooks/use-cena', () => ({
  useCena: vi.fn(),
}))

vi.mock('@/shared/hooks/use-spreadsheet', () => ({
  useSpreadsheet: vi.fn(),
}))

vi.mock('@/shared/hooks/use-session', () => ({
  useSession: () => ({ user, signOut }),
}))

vi.mock('@/shared/hooks/use-instalacao-prompt', () => ({
  useInstalacaoPrompt: vi.fn(),
}))

vi.mock('@/shared/service/drive/service', () => ({
  driveService: {
    listPeople: vi.fn(),
  },
}))

vi.mock('@/shared/config/environment/environment', () => ({
  environment: { appVersion: '1.2.3' },
}))

function setDevice(userAgent: string, maxTouchPoints = 0): void {
  Object.defineProperty(window.navigator, 'userAgent', {
    value: userAgent,
    configurable: true,
  })
  Object.defineProperty(window.navigator, 'maxTouchPoints', {
    value: maxTouchPoints,
    configurable: true,
  })
}

function setStandalone(value: boolean): void {
  Object.defineProperty(window.navigator, 'standalone', {
    value,
    configurable: true,
  })
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) => ({ matches: false, media: query }) as MediaQueryList,
  )
}

// Dispara o `beforeinstallprompt` de verdade no módulo real de
// `instalacao-prompt` (não mockado) — usado só no teste que confere o
// descarte do evento depois do `prompt()`.
function dispatchBeforeInstallPrompt(promptFn: () => Promise<void>): void {
  const evento = new Event('beforeinstallprompt', { cancelable: true })
  Object.assign(evento, {
    prompt: promptFn,
    userChoice: Promise.resolve({ outcome: 'dismissed', platform: 'android' }),
  })
  window.dispatchEvent(evento)
}

async function renderAjustesHook(dados?: DadosContas) {
  const wrapper = dados
    ? ({ children }: { children: ReactNode }) => (
        <ContasContext.Provider value={{ dados } as unknown as ContasContextValue}>
          {children}
        </ContasContext.Provider>
      )
    : undefined
  const view = renderHook(() => useAjustesPage(), { wrapper })

  await act(async () => {
    await Promise.resolve()
  })

  return view
}

describe('useAjustesPage', () => {
  beforeEach(() => {
    signOut.mockReset()
    vi.mocked(driveService.listPeople).mockReset()
    vi.mocked(useSpreadsheet).mockReturnValue({ active } as unknown as ReturnType<
      typeof useSpreadsheet
    >)
    vi.mocked(useInstalacaoPrompt).mockReturnValue({ evento: null, appInstalado: false })
    setDevice(DESKTOP_WINDOWS, 0)
    Reflect.deleteProperty(window.navigator, 'standalone')
  })

  afterEach(() => {
    vi.clearAllMocks()
    Reflect.deleteProperty(window.navigator, 'standalone')
    resetarInstalacaoParaTeste()
  })

  it('declara a pose ajustes', async () => {
    vi.mocked(driveService.listPeople).mockResolvedValue([
      { email: 'lucas@x.com', name: 'Lucas Viscaino', role: 'owner' },
    ])

    await renderAjustesHook()

    expect(useCena).toHaveBeenCalledWith('ajustes')
  })

  it('com duas pessoas mostra as iniciais e o nome de Lucas e Yasmin', async () => {
    vi.mocked(driveService.listPeople).mockResolvedValue([
      { email: 'lucas@x.com', name: 'Lucas Viscaino', role: 'owner' },
      { email: 'yasmin@x.com', name: 'Yasmin Legnani', role: 'writer' },
    ])

    const { result } = await renderAjustesHook()

    expect(result.current.selfInitial).toBe('L')
    expect(result.current.otherInitial).toBe('Y')
    expect(result.current.coupleName).toBe('Lucas e Yasmin')
    expect(result.current.highlightInvite).toBe(false)
    expect(result.current.accessList).toEqual([
      { key: 'lucas@x.com', label: 'Você', email: 'lucas@x.com', roleLabel: 'Dono' },
      { key: 'yasmin@x.com', label: 'Yasmin', email: 'yasmin@x.com', roleLabel: 'Pode editar' },
    ])
  })

  it('papel de quem só lê aparece como Só leitura', async () => {
    vi.mocked(driveService.listPeople).mockResolvedValue([
      { email: 'lucas@x.com', name: 'Lucas Viscaino', role: 'owner' },
      { email: 'yasmin@x.com', name: 'Yasmin Legnani', role: 'reader' },
    ])

    const { result } = await renderAjustesHook()

    expect(result.current.accessList[1]?.roleLabel).toBe('Só leitura')
  })

  it('sem nome no Google, usa o primeiro nome do e-mail (não "Yasmin.s")', async () => {
    vi.mocked(driveService.listPeople).mockResolvedValue([
      { email: 'lucas@x.com', name: 'Lucas Viscaino', role: 'owner' },
      { email: 'yasmin.s@x.com', name: '', role: 'writer' },
    ])

    const { result } = await renderAjustesHook()

    expect(result.current.otherInitial).toBe('Y')
    expect(result.current.coupleName).toBe('Lucas e Yasmin')
    expect(result.current.accessList[1]?.label).toBe('Yasmin')
  })

  it('com 3+ pessoas, o par do casal é quem mais aparece nos dados', async () => {
    vi.mocked(driveService.listPeople).mockResolvedValue([
      { email: 'lucas@x.com', name: 'Lucas Viscaino', role: 'owner' },
      { email: 'carlos@x.com', name: 'Carlos Contador', role: 'reader' },
      { email: 'yasmin@x.com', name: 'Yasmin Legnani', role: 'writer' },
    ])
    const dados = dadosVazios({ contas: [umaConta({ dono: 'yasmin@x.com' })] })

    const { result } = await renderAjustesHook(dados)

    expect(result.current.coupleName).toBe('Lucas e Yasmin')
    expect(result.current.otherInitial).toBe('Y')
    expect(result.current.accessList.map((p) => p.label)).toEqual(['Você', 'Carlos', 'Yasmin'])
  })

  it('com uma pessoa só mostra uma inicial e destaca Convidar', async () => {
    vi.mocked(driveService.listPeople).mockResolvedValue([
      { email: 'lucas@x.com', name: 'Lucas Viscaino', role: 'owner' },
    ])

    const { result } = await renderAjustesHook()

    expect(result.current.otherInitial).toBeNull()
    expect(result.current.coupleName).toBe('Lucas')
    expect(result.current.highlightInvite).toBe(true)
    expect(result.current.accessList).toEqual([
      { key: 'lucas@x.com', label: 'Você', email: 'lucas@x.com', roleLabel: 'Dono' },
    ])
  })

  it('lista de acesso indisponível mostra só Você, sem quebrar', async () => {
    vi.mocked(driveService.listPeople).mockRejectedValue(new Error('403'))

    const { result } = await renderAjustesHook()

    expect(result.current.accessList).toEqual([
      { key: 'lucas@x.com', label: 'Você', email: 'lucas@x.com', roleLabel: 'Dono' },
    ])
    expect(result.current.otherInitial).toBeNull()
    expect(result.current.highlightInvite).toBe(true)
  })

  it('lista de acesso indisponível e planilha não é sua mostra Pode editar, não Dono', async () => {
    vi.mocked(useSpreadsheet).mockReturnValue({
      active: { ...active, ownedByMe: false },
    } as unknown as ReturnType<typeof useSpreadsheet>)
    vi.mocked(driveService.listPeople).mockRejectedValue(new Error('403'))

    const { result } = await renderAjustesHook()

    expect(result.current.accessList).toEqual([
      { key: 'lucas@x.com', label: 'Você', email: 'lucas@x.com', roleLabel: 'Pode editar' },
    ])
  })

  it('sem planilha ativa e lista de acesso indisponível, omite o selo de papel', async () => {
    vi.mocked(useSpreadsheet).mockReturnValue({ active: null } as unknown as ReturnType<
      typeof useSpreadsheet
    >)
    vi.mocked(driveService.listPeople).mockResolvedValue([])

    const { result } = await renderAjustesHook()

    expect(result.current.accessList).toEqual([
      { key: 'lucas@x.com', label: 'Você', email: 'lucas@x.com', roleLabel: undefined },
    ])
  })

  it('driveUrl monta a URL de abrir no Drive a partir do id ativo', async () => {
    vi.mocked(driveService.listPeople).mockResolvedValue([])

    const { result } = await renderAjustesHook()

    expect(result.current.driveUrl).toBe('https://docs.google.com/spreadsheets/d/sheet-1')
  })

  it('appVersion vem do environment', async () => {
    vi.mocked(driveService.listPeople).mockResolvedValue([])

    const { result } = await renderAjustesHook()

    expect(result.current.appVersion).toBe('1.2.3')
  })

  it('handleSignOut chama signOut', async () => {
    vi.mocked(driveService.listPeople).mockResolvedValue([])
    signOut.mockResolvedValue(undefined)

    const { result } = await renderAjustesHook()

    await act(async () => {
      await result.current.handleSignOut()
    })

    expect(signOut).toHaveBeenCalledTimes(1)
  })

  describe('installInfo', () => {
    beforeEach(() => {
      vi.mocked(driveService.listPeople).mockResolvedValue([])
    })

    it('instalado (standalone) esconde a linha', async () => {
      setDevice(IPHONE_SAFARI, 5)
      setStandalone(true)

      const { result } = await renderAjustesHook()

      expect(result.current.installInfo).toEqual({ kind: 'hidden' })
    })

    it('computador esconde a linha', async () => {
      setDevice(DESKTOP_WINDOWS, 0)

      const { result } = await renderAjustesHook()

      expect(result.current.installInfo).toEqual({ kind: 'hidden' })
    })

    it('iPhone Safari mostra os passos do Safari', async () => {
      setDevice(IPHONE_SAFARI, 5)

      const { result } = await renderAjustesHook()

      expect(result.current.installInfo.kind).toBe('steps')
      if (result.current.installInfo.kind === 'steps') {
        expect(result.current.installInfo.steps.join(' ')).toContain('Adicionar à Tela de Início')
        expect(result.current.installInfo.steps.join(' ')).toContain('barra do Safari')
      }
    })

    it('iPhone com Chrome (CriOS) mostra os passos genéricos de iOS', async () => {
      setDevice(IPHONE_CHROME, 5)

      const { result } = await renderAjustesHook()

      expect(result.current.installInfo.kind).toBe('steps')
      if (result.current.installInfo.kind === 'steps') {
        expect(result.current.installInfo.steps.join(' ')).toContain(
          'ícone de compartilhar ao lado da barra de endereço',
        )
      }
    })

    it('Android sem o evento capturado mostra os passos do Chrome', async () => {
      setDevice(ANDROID_CHROME, 5)
      vi.mocked(useInstalacaoPrompt).mockReturnValue({ evento: null, appInstalado: false })

      const { result } = await renderAjustesHook()

      expect(result.current.installInfo.kind).toBe('steps')
      if (result.current.installInfo.kind === 'steps') {
        expect(result.current.installInfo.steps.join(' ')).toContain('menu ⋮ do Chrome')
      }
    })

    it('Android com o evento capturado mostra o botão de instalar', async () => {
      setDevice(ANDROID_CHROME, 5)
      const promptFn = vi.fn().mockResolvedValue(undefined)
      const evento = { prompt: promptFn } as unknown as EventoAntesInstalar
      vi.mocked(useInstalacaoPrompt).mockReturnValue({ evento, appInstalado: false })

      const { result } = await renderAjustesHook()

      const { installInfo } = result.current
      expect(installInfo.kind).toBe('button')
      if (installInfo.kind === 'button') {
        await act(async () => {
          await installInfo.install()
        })
        expect(promptFn).toHaveBeenCalledTimes(1)
      }
    })

    it('depois de usar o Instalar, o botão some e voltam os passos', async () => {
      setDevice(ANDROID_CHROME, 5)

      // Usa o módulo real de captura (não mockado): é o `instalarApp` do
      // hook que chama `consumirInstalacao()` de verdade depois do
      // `prompt()`, e é isso que este teste confere.
      iniciarCapturaInstalacao()
      const promptFn = vi.fn().mockResolvedValue(undefined)
      dispatchBeforeInstallPrompt(promptFn)
      vi.mocked(useInstalacaoPrompt).mockImplementation(() => {
        const { evento, appInstalado } = obterEstadoInstalacao()
        return { evento, appInstalado }
      })

      const { result, rerender } = await renderAjustesHook()

      expect(result.current.installInfo.kind).toBe('button')

      const { installInfo } = result.current
      if (installInfo.kind === 'button') {
        await act(async () => {
          await installInfo.install()
        })
      }

      rerender()

      expect(promptFn).toHaveBeenCalledTimes(1)
      expect(result.current.installInfo.kind).toBe('steps')
    })
  })

  it('toggleInstallSteps alterna a exibição do passo a passo', async () => {
    setDevice(IPHONE_SAFARI, 5)
    vi.mocked(driveService.listPeople).mockResolvedValue([])

    const { result } = await renderAjustesHook()

    expect(result.current.showInstallSteps).toBe(false)

    act(() => {
      result.current.toggleInstallSteps()
    })

    expect(result.current.showInstallSteps).toBe(true)
  })
})
