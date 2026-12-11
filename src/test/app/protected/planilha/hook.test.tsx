import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { usePlanilhaPage } from '@/app/protected/planilha/hook'
import { GoogleApiError } from '@/shared/service/google-api-error'

const { select, create, refresh, getAccessToken, getFile, pickSpreadsheet, navigate } = vi.hoisted(
  () => ({
    select: vi.fn(),
    create: vi.fn(),
    refresh: vi.fn(),
    getAccessToken: vi.fn(),
    getFile: vi.fn(),
    pickSpreadsheet: vi.fn(),
    navigate: vi.fn(),
  }),
)

vi.mock('@/shared/hooks/use-spreadsheet', () => ({
  useSpreadsheet: () => ({
    status: 'ready',
    active: null,
    candidates: [],
    error: null,
    select,
    create,
    refresh,
  }),
}))

vi.mock('@/shared/hooks/use-session', () => ({
  useSession: () => ({ user: { email: 'lucas@x.com', name: 'Lucas Viscaino' }, getAccessToken }),
}))

vi.mock('@/shared/service/drive/service', () => ({
  driveService: { getFile },
}))

vi.mock('@/shared/service/picker/service', () => ({
  pickerService: { pickSpreadsheet },
}))

vi.mock('react-router-dom', () => ({
  useNavigate: () => navigate,
}))

const MARKED_FILE = {
  id: 'file-1',
  name: 'Junto$',
  ownedByMe: false,
  modifiedTime: '2026-01-01T00:00:00.000Z',
  appProperties: { app: 'junto', schemaVersion: '1' },
}

const UNMARKED_FILE = {
  id: 'file-2',
  name: 'Outra planilha',
  ownedByMe: false,
  modifiedTime: '2026-01-01T00:00:00.000Z',
}

describe('usePlanilhaPage', () => {
  beforeEach(() => {
    select.mockReset()
    create.mockReset()
    refresh.mockReset()
    getAccessToken.mockReset().mockReturnValue('token-123')
    getFile.mockReset()
    pickSpreadsheet.mockReset()
    navigate.mockReset()
  })

  it('primeiro nome é a primeira palavra do nome da sessão', () => {
    const { result } = renderHook(() => usePlanilhaPage())

    expect(result.current.firstName).toBe('Lucas')
  })

  it('abrir compartilhada ativa a planilha quando ela tem a marca do app', async () => {
    pickSpreadsheet.mockResolvedValueOnce(MARKED_FILE.id)
    getFile.mockResolvedValueOnce(MARKED_FILE)

    const { result } = renderHook(() => usePlanilhaPage())

    await act(async () => {
      await result.current.handleOpenShared()
    })

    expect(pickSpreadsheet).toHaveBeenCalledWith('token-123')
    expect(getFile).toHaveBeenCalledWith(MARKED_FILE.id)
    expect(select).toHaveBeenCalledWith(MARKED_FILE)
    expect(refresh).toHaveBeenCalled()
    expect(result.current.error).toBeNull()
    expect(result.current.isRefused).toBe(false)
  })

  it('abrir compartilhada recusa planilha sem a marca', async () => {
    pickSpreadsheet.mockResolvedValueOnce(UNMARKED_FILE.id)
    getFile.mockResolvedValueOnce(UNMARKED_FILE)

    const { result } = renderHook(() => usePlanilhaPage())

    await act(async () => {
      await result.current.handleOpenShared()
    })

    expect(result.current.error).toBe(
      'Essa planilha não foi criada pelo Junto$. Peça para quem te convidou compartilhar a planilha do app.',
    )
    expect(result.current.isRefused).toBe(true)
    expect(select).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
  })

  it('cancelar o seletor não mostra erro', async () => {
    pickSpreadsheet.mockResolvedValueOnce(null)

    const { result } = renderHook(() => usePlanilhaPage())

    await act(async () => {
      await result.current.handleOpenShared()
    })

    expect(getFile).not.toHaveBeenCalled()
    expect(select).not.toHaveBeenCalled()
    expect(result.current.error).toBeNull()
  })

  it('criar mostra erro perto do botão quando o Google recusa', async () => {
    create.mockRejectedValueOnce(new GoogleApiError('O Google recusou o pedido', 'FAILED', 400))

    const { result } = renderHook(() => usePlanilhaPage())

    await act(async () => {
      await result.current.handleCreate()
    })

    expect(result.current.error).toBe('O Google recusou o pedido')
    expect(navigate).not.toHaveBeenCalled()
  })

  it('criar navega para /convite depois de criar com sucesso', async () => {
    create.mockResolvedValueOnce(undefined)

    const { result } = renderHook(() => usePlanilhaPage())

    await act(async () => {
      await result.current.handleCreate()
    })

    expect(navigate).toHaveBeenCalledWith('/convite', { state: { aposCriar: true } })
  })

  it('criar limpa o erro ao tentar de novo', async () => {
    create.mockRejectedValueOnce(new Error('falhou'))
    create.mockResolvedValueOnce(undefined)

    const { result } = renderHook(() => usePlanilhaPage())

    await act(async () => {
      await result.current.handleCreate()
    })
    expect(result.current.error).toBe('falhou')

    let pending: Promise<void> = Promise.resolve()
    act(() => {
      pending = result.current.handleCreate()
    })
    expect(result.current.error).toBeNull()

    await act(async () => {
      await pending
    })
  })
})
