import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTestePage } from '@/app/protected/teste/hook'
import type { AppFile } from '@/shared/config/google/app-file'
import { GoogleApiError } from '@/shared/service/google-api-error'
import { sheetsService } from '@/shared/service/sheets/service'

const active: AppFile = { id: 'sheet-1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
const user = { email: 'a@x.com', name: 'Ana' }

vi.mock('@/shared/hooks/use-spreadsheet', () => ({
  useSpreadsheet: () => ({ active }),
}))

vi.mock('@/shared/hooks/use-session', () => ({
  useSession: () => ({ user }),
}))

vi.mock('@/shared/service/sheets/service', () => ({
  sheetsService: {
    appendRow: vi.fn(),
    readRows: vi.fn(),
  },
}))

describe('useTestePage', () => {
  beforeEach(() => {
    vi.mocked(sheetsService.appendRow).mockReset()
    vi.mocked(sheetsService.readRows).mockReset().mockResolvedValue([])
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('gravar adiciona linha com data ISO, e-mail de quem gravou e texto, e recarrega a lista', async () => {
    const now = new Date('2026-12-11T10:00:00.000Z')
    vi.setSystemTime(now)
    vi.mocked(sheetsService.appendRow).mockResolvedValue(undefined)

    const { result } = renderHook(() => useTestePage())

    await act(async () => {
      await Promise.resolve()
    })

    act(() => {
      result.current.setText('oi')
    })

    vi.mocked(sheetsService.readRows).mockResolvedValueOnce([[now.toISOString(), 'a@x.com', 'oi']])

    await act(async () => {
      await result.current.handleSave()
    })

    expect(sheetsService.appendRow).toHaveBeenCalledWith('sheet-1', [
      now.toISOString(),
      'a@x.com',
      'oi',
    ])
    expect(sheetsService.readRows).toHaveBeenCalledTimes(2)
    expect(result.current.rows).toEqual([[now.toISOString(), 'a@x.com', 'oi']])
    expect(result.current.text).toBe('')
    expect(result.current.error).toBeNull()
  })

  it('token vencido ao gravar mostra o erro da ação', async () => {
    const tokenError = new GoogleApiError('Sua sessão expirou', 'UNAUTHORIZED', 401)
    vi.mocked(sheetsService.appendRow).mockRejectedValueOnce(tokenError)

    const { result } = renderHook(() => useTestePage())

    await act(async () => {
      await Promise.resolve()
    })

    act(() => {
      result.current.setText('oi')
    })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.error).toBe('Sua sessão expirou')
  })

  it('não grava texto vazio', async () => {
    const { result } = renderHook(() => useTestePage())

    await act(async () => {
      await Promise.resolve()
    })

    act(() => {
      result.current.setText('   ')
    })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(sheetsService.appendRow).not.toHaveBeenCalled()
  })

  it('resposta antiga da leitura não sobrescreve a mais nova', async () => {
    const { result } = renderHook(() => useTestePage())

    await act(async () => {
      await Promise.resolve()
    })

    let resolveFirst: (rows: string[][]) => void = () => {}
    let resolveSecond: (rows: string[][]) => void = () => {}

    vi.mocked(sheetsService.readRows)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = resolve
          }),
      )

    // Duas recargas disparadas em sequência, antes de qualquer uma
    // terminar — a segunda é a "mais nova".
    act(() => {
      void result.current.handleRefresh()
      void result.current.handleRefresh()
    })

    // A segunda (mais nova) resolve primeiro...
    await act(async () => {
      resolveSecond([['b']])
      await Promise.resolve()
    })

    // ...e só depois a primeira (mais velha) resolve.
    await act(async () => {
      resolveFirst([['a']])
      await Promise.resolve()
    })

    // O resultado precisa refletir a resposta mais nova (b): a mais velha
    // (a), que chegou depois mas corresponde a uma chamada anterior, não
    // pode sobrescrevê-lo.
    expect(result.current.rows).toEqual([['b']])
  })
})
