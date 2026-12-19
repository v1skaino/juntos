import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { AppFile } from '@/shared/config/google/app-file'
import { SessionContext } from '@/shared/contexts/session/context'
import { SessionStatus } from '@/shared/contexts/session/types'
import type { SessionContextValue } from '@/shared/contexts/session/types'
import type { SpreadsheetContextValue } from '@/shared/contexts/spreadsheet/types'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { ProtectedRoutes } from '@/shared/router/protected-routes'

// `AppLayout` (usado pelo `ProtectedRoutes`) mostra o `ReconnectBanner`, que
// por sua vez chama `useSession()` — por isso o teste precisa de uma sessão
// válida no contexto, mesmo não sendo o foco aqui.
vi.mock('@/shared/contexts/spreadsheet/spreadsheet-context', () => ({
  SpreadsheetProvider: ({ children }: { children: ReactNode }) => children,
}))

// Marca onde o `ContasProvider` envolve a árvore, sem carregar contas de
// verdade.
vi.mock('@/shared/contexts/contas/contas-provider', () => ({
  ContasProvider: ({ children }: { children: ReactNode }) => (
    <div data-testid="contas-provider">{children}</div>
  ),
}))

// Marca onde o `TemaProvider` envolve a árvore, com um tema fixo.
vi.mock('@/shared/contexts/tema/tema-provider', async () => {
  const { TemaContext } = await import('@/shared/contexts/tema/context')
  return {
    TemaProvider: ({ children }: { children: ReactNode }) => (
      <TemaContext.Provider value={{ tema: 'coral', escolher: vi.fn() }}>
        <div data-testid="tema-provider">{children}</div>
      </TemaContext.Provider>
    ),
  }
})

vi.mock('@/shared/hooks/use-spreadsheet', () => ({
  useSpreadsheet: vi.fn(),
}))

const SESSION_VALUE: SessionContextValue = {
  status: SessionStatus.SignedIn,
  user: { email: 'a@a.com', name: 'A' },
  signIn: vi.fn(),
  reconnect: vi.fn(),
  signOut: vi.fn(),
  getAccessToken: () => 'tok',
  redirectError: null,
}

function makeSpreadsheetValue(
  overrides: Partial<SpreadsheetContextValue>,
): SpreadsheetContextValue {
  return {
    status: 'ready',
    active: null,
    candidates: [],
    error: null,
    select: vi.fn(),
    create: vi.fn(),
    refresh: vi.fn(),
    ...overrides,
  }
}

function renderProtectedRoutesAt(path: string) {
  return render(
    <SessionContext.Provider value={SESSION_VALUE}>
      <MemoryRouter initialEntries={[path]}>
        <ProtectedRoutes />
      </MemoryRouter>
    </SessionContext.Provider>,
  )
}

describe('ProtectedRoutes', () => {
  it('status loading mostra o loader de tela cheia', () => {
    vi.mocked(useSpreadsheet).mockReturnValue(makeSpreadsheetValue({ status: 'loading' }))

    renderProtectedRoutesAt('/')

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })

  it('sem planilha ativa, /convite redireciona para /planilha', () => {
    vi.mocked(useSpreadsheet).mockReturnValue(
      makeSpreadsheetValue({ status: 'ready', active: null }),
    )

    renderProtectedRoutesAt('/convite')

    // `PlanilhaPage` já segue o visual aprovado (sem o `<h1>Planilha</h1>`
    // provisório): a saudação com o primeiro nome é o que confirma que caiu
    // nela.
    expect(screen.getByRole('heading', { name: 'Oi, A.' })).toBeInTheDocument()
  })

  it('com planilha ativa, / redireciona para /teste', () => {
    const file: AppFile = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(useSpreadsheet).mockReturnValue(
      makeSpreadsheetValue({ status: 'ready', active: file, candidates: [file] }),
    )

    renderProtectedRoutesAt('/')

    expect(screen.getByRole('heading', { name: 'Teste' })).toBeInTheDocument()
  })

  it('com planilha ativa, /ajustes mostra a tela de ajustes', () => {
    const file: AppFile = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(useSpreadsheet).mockReturnValue(
      makeSpreadsheetValue({ status: 'ready', active: file, candidates: [file] }),
    )

    renderProtectedRoutesAt('/ajustes')

    expect(screen.getByRole('heading', { name: 'Ajustes' })).toBeInTheDocument()
  })

  it('só as rotas com dados das contas ficam dentro do ContasProvider', () => {
    const file: AppFile = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(useSpreadsheet).mockReturnValue(
      makeSpreadsheetValue({ status: 'ready', active: file, candidates: [file] }),
    )

    const { unmount } = renderProtectedRoutesAt('/ajustes')
    expect(screen.getByTestId('contas-provider')).toContainElement(
      screen.getByRole('heading', { name: 'Ajustes' }),
    )
    unmount()

    renderProtectedRoutesAt('/planilha')
    expect(screen.queryByTestId('contas-provider')).not.toBeInTheDocument()
  })

  it('com planilha ativa, /ajustes/aparencia mostra a Aparência dentro do tema da pessoa', () => {
    const file: AppFile = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(useSpreadsheet).mockReturnValue(
      makeSpreadsheetValue({ status: 'ready', active: file, candidates: [file] }),
    )

    const { unmount } = renderProtectedRoutesAt('/ajustes/aparencia')
    expect(screen.getByTestId('contas-provider')).toContainElement(
      screen.getByTestId('tema-provider'),
    )
    expect(screen.getByTestId('tema-provider')).toContainElement(
      screen.getByRole('heading', { name: 'Aparência' }),
    )
    unmount()

    renderProtectedRoutesAt('/planilha')
    expect(screen.queryByTestId('tema-provider')).not.toBeInTheDocument()
  })
})
