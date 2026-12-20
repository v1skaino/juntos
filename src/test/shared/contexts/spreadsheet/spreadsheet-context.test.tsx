import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppFile } from '@/shared/config/google/app-file'
import { SessionContext } from '@/shared/contexts/session/context'
import { SessionStatus } from '@/shared/contexts/session/types'
import type { SessionContextValue } from '@/shared/contexts/session/types'
import { SpreadsheetProvider } from '@/shared/contexts/spreadsheet/spreadsheet-context'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { driveService } from '@/shared/service/drive/service'
import { migrarParaV2 } from '@/shared/service/contas/migracao'
import { safeStorage } from '@/shared/utils/safe-storage'

vi.mock('@/shared/service/drive/service', () => ({
  driveService: {
    findAppFiles: vi.fn(),
    createAppSpreadsheet: vi.fn(),
  },
}))

vi.mock('@/shared/service/contas/migracao', () => ({
  migrarParaV2: vi.fn(),
}))

vi.mock('@/shared/utils/safe-storage', () => ({
  safeStorage: {
    get: vi.fn(),
    set: vi.fn(),
    remove: vi.fn(),
  },
}))

function makeSessionValue(
  status: SessionStatus,
  user: SessionContextValue['user'] = null,
): SessionContextValue {
  return {
    status,
    user,
    signIn: vi.fn(),
    reconnect: vi.fn(),
    signOut: vi.fn(),
    getAccessToken: () => null,
    redirectError: null,
  }
}

// Depois de ativada (migrada/garantida), uma planilha sempre reflete
// `schemaVersion` '2' localmente — ver `garantirPlanilhaAtiva`.
function comSchemaV2(file: AppFile): AppFile {
  return { ...file, appProperties: { ...file.appProperties, schemaVersion: '2' } }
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
    vi.mocked(migrarParaV2).mockReset().mockResolvedValue(undefined)
  })

  it('carrega as planilhas marcadas ao montar, migra (ainda na v1/sem marca) e ativa a única encontrada', async () => {
    const file = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(driveService.findAppFiles).mockResolvedValue([file])

    const { result } = renderSpreadsheet(makeSessionValue(SessionStatus.SignedIn))

    await act(async () => {
      await Promise.resolve()
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.active).toEqual(comSchemaV2(file))
    expect(migrarParaV2).toHaveBeenCalledWith('1', expect.any(String), 'junto')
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

    await act(async () => {
      await result.current.select(file)
    })

    expect(result.current.active).toEqual(comSchemaV2(file))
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

  it('recarregar a planilha não desmonta a tela atual', async () => {
    const file = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(driveService.findAppFiles).mockResolvedValueOnce([file])

    const { result } = renderSpreadsheet(makeSessionValue(SessionStatus.SignedIn))

    await act(async () => {
      await Promise.resolve()
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.active).toEqual(comSchemaV2(file))

    // Uma recarga (ex.: `refresh`, ou a sessão voltando a `SignedIn`) ainda
    // não terminou — fica pendente de propósito, simulando uma busca em
    // andamento.
    let resolveReload: (files: AppFile[]) => void = () => {}
    vi.mocked(driveService.findAppFiles).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveReload = resolve
        }),
    )

    act(() => {
      void result.current.refresh()
    })

    // Enquanto a recarga está pendente, a tela atual não é desmontada: o
    // status não volta para `loading` e a planilha ativa continua a mesma.
    expect(result.current.status).toBe('ready')
    expect(result.current.active).toEqual(comSchemaV2(file))

    await act(async () => {
      resolveReload([file])
      await Promise.resolve()
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.active).toEqual(comSchemaV2(file))
  })

  it('uma resposta de load antiga não sobrescreve uma mais nova', async () => {
    const fileA = { id: 'a', name: 'A', ownedByMe: true, modifiedTime: 't' }
    const fileB = { id: 'b', name: 'B', ownedByMe: true, modifiedTime: 't' }

    // Deixa a carga do mount terminar primeiro (sem planilhas), para isolar
    // o teste nas duas chamadas de `refresh` feitas abaixo.
    vi.mocked(driveService.findAppFiles).mockResolvedValueOnce([])

    const { result } = renderSpreadsheet(makeSessionValue(SessionStatus.SignedIn))

    await act(async () => {
      await Promise.resolve()
    })

    expect(result.current.status).toBe('ready')

    let resolveFirst: (files: AppFile[]) => void = () => {}
    let resolveSecond: (files: AppFile[]) => void = () => {}

    vi.mocked(driveService.findAppFiles)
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
      void result.current.refresh()
      void result.current.refresh()
    })

    // A segunda (mais nova) resolve primeiro...
    await act(async () => {
      resolveSecond([fileB])
      await Promise.resolve()
    })

    // ...e só depois a primeira (mais velha) resolve.
    await act(async () => {
      resolveFirst([fileA])
      await Promise.resolve()
    })

    // O resultado precisa refletir a resposta mais nova (B): a mais velha
    // (A), que chegou depois mas corresponde a uma chamada anterior, não
    // pode sobrescrevê-lo.
    expect(result.current.active).toEqual(comSchemaV2(fileB))
  })

  it('create não grava erro no contexto: a falha é só repassada', async () => {
    const createError = new Error('falha ao criar')
    vi.mocked(driveService.createAppSpreadsheet).mockRejectedValue(createError)

    const { result } = renderSpreadsheet(makeSessionValue(SessionStatus.SignedIn))

    await act(async () => {
      await Promise.resolve()
    })

    await act(async () => {
      await expect(result.current.create()).rejects.toThrow('falha ao criar')
    })

    expect(result.current.error).toBeNull()
  })

  it('select de uma planilha v1 (schemaVersion 1) dispara a migração para v2', async () => {
    const sessionValue = makeSessionValue(SessionStatus.SignedIn, {
      email: 'lucas@x.com',
      name: 'Lucas',
    })
    const { result } = renderSpreadsheet(sessionValue)

    await act(async () => {
      await Promise.resolve()
    })

    const file = {
      id: 'v1',
      name: 'Junto$',
      ownedByMe: true,
      modifiedTime: 't',
      appProperties: { app: 'junto', schemaVersion: '1' },
    }

    await act(async () => {
      await result.current.select(file)
    })

    expect(result.current.active).toEqual(comSchemaV2(file))
    expect(migrarParaV2).toHaveBeenCalledWith('v1', expect.any(String), 'lucas@x.com')
  })

  it('trocar A→B rápido termina com B ativa (resposta da escolha antiga não sobrescreve)', async () => {
    const fileA = { id: 'a', name: 'A', ownedByMe: true, modifiedTime: 't' }
    const fileB = { id: 'b', name: 'B', ownedByMe: true, modifiedTime: 't' }

    const { result } = renderSpreadsheet(makeSessionValue(SessionStatus.SignedIn))

    await act(async () => {
      await Promise.resolve()
    })

    let resolveA: () => void = () => {}
    let resolveB: () => void = () => {}

    vi.mocked(migrarParaV2)
      .mockImplementationOnce(() => new Promise((resolve) => (resolveA = resolve)))
      .mockImplementationOnce(() => new Promise((resolve) => (resolveB = resolve)))

    // Duas escolhas em sequência, antes de qualquer uma terminar — a
    // segunda (B) é a mais nova.
    act(() => {
      void result.current.select(fileA)
      void result.current.select(fileB)
    })

    // B (a mais nova) resolve primeiro...
    await act(async () => {
      resolveB()
      await Promise.resolve()
    })

    expect(result.current.active).toEqual(comSchemaV2(fileB))

    // ...e só depois A (a mais velha) resolve: não pode atropelar B.
    await act(async () => {
      resolveA()
      await Promise.resolve()
    })

    expect(result.current.active).toEqual(comSchemaV2(fileB))
  })

  it('select de uma planilha já na v2 não dispara a migração', async () => {
    const sessionValue = makeSessionValue(SessionStatus.SignedIn, {
      email: 'lucas@x.com',
      name: 'Lucas',
    })
    const { result } = renderSpreadsheet(sessionValue)

    await act(async () => {
      await Promise.resolve()
    })

    const file = {
      id: 'v2',
      name: 'Junto$',
      ownedByMe: true,
      modifiedTime: 't',
      appProperties: { app: 'junto', schemaVersion: '2' },
    }

    await act(async () => {
      await result.current.select(file)
    })

    expect(result.current.active).toEqual(file)
    expect(migrarParaV2).not.toHaveBeenCalled()
  })

  it('migração que falha no load: status vira error com mensagem, planilha não usada ainda', async () => {
    const file = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(driveService.findAppFiles).mockResolvedValue([file])
    vi.mocked(migrarParaV2).mockRejectedValueOnce(new Error('falha ao migrar'))

    const { result } = renderSpreadsheet(makeSessionValue(SessionStatus.SignedIn))

    await act(async () => {
      await Promise.resolve()
    })

    expect(result.current.status).toBe('error')
    expect(result.current.error).toBe('falha ao migrar')
    expect(result.current.active).toBeNull()
  })

  it('dado não é usado antes da migração terminar: active fica null e status loading enquanto a migração está pendente', async () => {
    const file = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(driveService.findAppFiles).mockResolvedValue([file])

    let resolveMigracao: () => void = () => {}
    vi.mocked(migrarParaV2).mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveMigracao = resolve
        }),
    )

    const { result } = renderSpreadsheet(makeSessionValue(SessionStatus.SignedIn))

    await act(async () => {
      await Promise.resolve()
    })

    expect(result.current.status).toBe('loading')
    expect(result.current.active).toBeNull()

    await act(async () => {
      resolveMigracao()
      await Promise.resolve()
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.active).toEqual(comSchemaV2(file))
  })

  it('retry via refresh depois de uma migração que falhou', async () => {
    const file = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(driveService.findAppFiles).mockResolvedValue([file])
    vi.mocked(migrarParaV2).mockRejectedValueOnce(new Error('falha ao migrar'))

    const { result } = renderSpreadsheet(makeSessionValue(SessionStatus.SignedIn))

    await act(async () => {
      await Promise.resolve()
    })

    expect(result.current.status).toBe('error')

    vi.mocked(migrarParaV2).mockResolvedValueOnce(undefined)

    await act(async () => {
      await result.current.refresh()
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.active).toEqual(comSchemaV2(file))
  })

  it('criar duas vezes seguidas cria uma planilha só (mesma promise devolvida)', async () => {
    const file = {
      id: '1',
      name: 'Junto$',
      ownedByMe: true,
      modifiedTime: 't',
      appProperties: { app: 'junto', schemaVersion: '2' },
    }
    let resolveCreate: (file: AppFile) => void = () => {}
    vi.mocked(driveService.createAppSpreadsheet).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve
        }),
    )

    const { result } = renderSpreadsheet(makeSessionValue(SessionStatus.SignedIn))

    await act(async () => {
      await Promise.resolve()
    })

    let primeira!: Promise<void>
    let segunda!: Promise<void>
    act(() => {
      primeira = result.current.create()
      segunda = result.current.create()
    })

    expect(primeira).toBe(segunda)

    await act(async () => {
      await Promise.resolve()
    })

    expect(driveService.createAppSpreadsheet).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveCreate(file)
      await primeira
    })

    expect(result.current.active).toEqual(file)
  })

  it('criar quando já existe uma planilha sua ativa a existente em vez de criar outra', async () => {
    const existente = {
      id: 'existe',
      name: 'Junto$',
      ownedByMe: true,
      modifiedTime: 't',
      appProperties: { app: 'junto', schemaVersion: '2' },
    }

    const { result } = renderSpreadsheet(makeSessionValue(SessionStatus.SignedIn))

    await act(async () => {
      await Promise.resolve()
    })

    vi.mocked(driveService.findAppFiles).mockResolvedValueOnce([existente])

    await act(async () => {
      await result.current.create()
    })

    expect(driveService.createAppSpreadsheet).not.toHaveBeenCalled()
    expect(result.current.active).toEqual(existente)
  })
})
