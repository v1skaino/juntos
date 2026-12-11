import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SessionContext } from '@/shared/contexts/session/context'
import { SessionStatus } from '@/shared/contexts/session/types'
import type { SessionContextValue } from '@/shared/contexts/session/types'
import { SpreadsheetProvider } from '@/shared/contexts/spreadsheet/spreadsheet-context'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { driveService } from '@/shared/service/drive/service'
import { safeStorage } from '@/shared/utils/safe-storage'

vi.mock('@/shared/service/drive/service', () => ({
  driveService: {
    findAppFiles: vi.fn(),
    createAppSpreadsheet: vi.fn(),
  },
}))

vi.mock('@/shared/utils/safe-storage', () => ({
  safeStorage: {
    get: vi.fn(),
    set: vi.fn(),
    remove: vi.fn(),
  },
}))

function makeSessionValue(status: SessionStatus): SessionContextValue {
  return {
    status,
    user: null,
    signIn: vi.fn(),
    reconnect: vi.fn(),
    signOut: vi.fn(),
    getAccessToken: () => null,
  }
}

function renderSpreadsheet(sessionValue: SessionContextValue) {
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <SessionContext.Provider value={sessionValue}>
        <SpreadsheetProvider>{children}</SpreadsheetProvider>
      </SessionContext.Provider>
    )
  }

  return renderHook(() => useSpreadsheet(), { wrapper })
}

describe('SpreadsheetProvider', () => {
  beforeEach(() => {
    vi.mocked(driveService.findAppFiles).mockReset().mockResolvedValue([])
    vi.mocked(driveService.createAppSpreadsheet).mockReset()
    vi.mocked(safeStorage.get).mockReset().mockReturnValue(null)
    vi.mocked(safeStorage.set).mockReset()
    vi.mocked(safeStorage.remove).mockReset()
  })

  it('carrega as planilhas marcadas ao montar e ativa a única encontrada', async () => {
    const file = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(driveService.findAppFiles).mockResolvedValue([file])

    const { result } = renderSpreadsheet(makeSessionValue(SessionStatus.SignedIn))

    await act(async () => {
      await Promise.resolve()
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.active).toEqual(file)
  })

  it('continua funcionando quando o localStorage lança: select ativa a planilha mesmo assim', async () => {
    vi.mocked(safeStorage.set).mockImplementation(() => {
      throw new Error('indisponível')
    })

    const { result } = renderSpreadsheet(makeSessionValue(SessionStatus.SignedIn))

    await act(async () => {
      await Promise.resolve()
    })

    const file = { id: '2', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }

    act(() => {
      result.current.select(file)
    })

    expect(result.current.active).toEqual(file)
  })

  it('recarrega as planilhas quando a sessão volta a SignedIn', async () => {
    vi.mocked(driveService.findAppFiles).mockResolvedValue([])

    // O `wrapper` do `renderHook` é recriado a cada `rerender`, mas só
    // recebe `children` como prop — por isso a sessão atual fica numa
    // variável capturada pelo fechamento, e não numa prop.
    let sessionValue = makeSessionValue(SessionStatus.Expired)

    function Wrapper({ children }: { children: ReactNode }) {
      return (
        <SessionContext.Provider value={sessionValue}>
          <SpreadsheetProvider>{children}</SpreadsheetProvider>
        </SessionContext.Provider>
      )
    }

    const { rerender } = renderHook(() => useSpreadsheet(), { wrapper: Wrapper })

    await act(async () => {
      await Promise.resolve()
    })

    expect(driveService.findAppFiles).toHaveBeenCalledTimes(1)

    sessionValue = makeSessionValue(SessionStatus.SignedIn)
    rerender()

    await act(async () => {
      await Promise.resolve()
    })

    expect(driveService.findAppFiles).toHaveBeenCalledTimes(2)
  })
})
