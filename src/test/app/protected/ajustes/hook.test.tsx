import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAjustesPage } from '@/app/protected/ajustes/hook'
import type { AppFile } from '@/shared/config/google/app-file'
import { useCena } from '@/shared/hooks/use-cena'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { driveService } from '@/shared/service/drive/service'

const active: AppFile = { id: 'sheet-1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
const user = { email: 'lucas@x.com', name: 'Lucas Viscaino' }
const signOut = vi.fn()

vi.mock('@/shared/hooks/use-cena', () => ({
  useCena: vi.fn(),
}))

vi.mock('@/shared/hooks/use-spreadsheet', () => ({
  useSpreadsheet: vi.fn(),
}))

vi.mock('@/shared/hooks/use-session', () => ({
  useSession: () => ({ user, signOut }),
}))

vi.mock('@/shared/service/drive/service', () => ({
  driveService: {
    listPeople: vi.fn(),
  },
}))

vi.mock('@/shared/config/environment/environment', () => ({
  environment: { appVersion: '1.2.3' },
}))

async function renderAjustesHook() {
  const view = renderHook(() => useAjustesPage())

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
  })

  afterEach(() => {
    vi.clearAllMocks()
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
      { key: 'yasmin@x.com', label: 'Yasmin', email: 'yasmin@x.com', roleLabel: 'Editora' },
    ])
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

  it('lista de acesso indisponível e planilha não é sua mostra Editora, não Dono', async () => {
    vi.mocked(useSpreadsheet).mockReturnValue({
      active: { ...active, ownedByMe: false },
    } as unknown as ReturnType<typeof useSpreadsheet>)
    vi.mocked(driveService.listPeople).mockRejectedValue(new Error('403'))

    const { result } = await renderAjustesHook()

    expect(result.current.accessList).toEqual([
      { key: 'lucas@x.com', label: 'Você', email: 'lucas@x.com', roleLabel: 'Editora' },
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

  it('toggleInstallSteps alterna a exibição do passo a passo', async () => {
    vi.mocked(driveService.listPeople).mockResolvedValue([])

    const { result } = await renderAjustesHook()

    expect(result.current.showInstallSteps).toBe(false)

    act(() => {
      result.current.toggleInstallSteps()
    })

    expect(result.current.showInstallSteps).toBe(true)
  })
})
