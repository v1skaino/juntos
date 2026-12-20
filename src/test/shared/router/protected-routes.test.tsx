import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppFile } from '@/shared/config/google/app-file'
import type { ContasStatus } from '@/shared/contexts/contas/context'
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

// Situação das contas que o `ContasProvider` falso entrega; cada teste ajusta.
const contasFalsas = vi.hoisted(() => ({
  status: 'ready' as ContasStatus,
  recarregar: vi.fn(),
  // quantas vezes o provider montou (cada montagem = uma leitura da planilha)
  montagens: 0,
}))

// Marca onde o `ContasProvider` envolve a árvore, sem carregar contas de
// verdade: entrega só o status e o `recarregar` que o teste escolheu.
vi.mock('@/shared/contexts/contas/contas-provider', async () => {
  const { ContasContext } = await import('@/shared/contexts/contas/context')
  const { dadosVazios } = await import('@/test/shared/domain/contas/dados-de-teste')
  const { useEffect } = await import('react')
  function ContasProviderFalso({ children }: { children: ReactNode }) {
    useEffect(() => {
      contasFalsas.montagens += 1
    }, [])
    return (
      <ContasContext.Provider
        value={{
          status: contasFalsas.status,
          dados: contasFalsas.status === 'ready' ? dadosVazios() : null,
          error: contasFalsas.status === 'error' ? 'falhou' : null,
          recarregar: contasFalsas.recarregar,
          acoes: {} as never,
          desfazer: vi.fn(),
        }}
      >
        <div data-testid="contas-provider">{children}</div>
      </ContasContext.Provider>
    )
  }
  return { ContasProvider: ContasProviderFalso }
})

// Marca onde o `AvisoDesfazerProvider` envolve a árvore.
vi.mock('@/shared/components/contas/aviso-desfazer', () => ({
  AvisoDesfazerProvider: ({ children }: { children: ReactNode }) => (
    <div data-testid="aviso-desfazer">{children}</div>
  ),
  useAvisoDesfazer: () => ({ avisarExclusao: () => undefined }),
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

const FILE: AppFile = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }

function comPlanilhaAtiva() {
  vi.mocked(useSpreadsheet).mockReturnValue(
    makeSpreadsheetValue({ status: 'ready', active: FILE, candidates: [FILE] }),
  )
}

describe('ProtectedRoutes', () => {
  beforeEach(() => {
    contasFalsas.status = 'ready'
    contasFalsas.recarregar = vi.fn().mockResolvedValue(undefined)
    contasFalsas.montagens = 0
  })

  it('ir pelo histórico para uma rota das contas que não existe volta ao Resumo sem reler as contas', async () => {
    comPlanilhaAtiva()
    let irPara: (caminho: string) => void = () => undefined
    const caminhos: string[] = []
    function GuardaNavegacao() {
      const navigate = useNavigate()
      const { pathname } = useLocation()
      if (caminhos.at(-1) !== pathname) caminhos.push(pathname)
      irPara = (caminho) => void navigate(caminho)
      return null
    }
    render(
      <SessionContext.Provider value={SESSION_VALUE}>
        <MemoryRouter initialEntries={['/resumo']}>
          <GuardaNavegacao />
          <ProtectedRoutes />
        </MemoryRouter>
      </SessionContext.Provider>,
    )
    expect(contasFalsas.montagens).toBe(1)

    act(() => irPara('/lancar/rota-inexistente'))

    // saída da tela (0,2 s) + o redirecionamento + outra saída
    await act(() => new Promise((resolve) => setTimeout(resolve, 600)))

    expect(caminhos).toEqual(['/resumo', '/lancar/rota-inexistente', '/resumo'])
    expect(screen.getByRole('heading', { name: 'Resumo' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Resumo' })).toHaveAttribute('aria-current', 'page')
    expect(contasFalsas.montagens).toBe(1)
  })

  it('Conta ou compra abre /lancar/conta e voltar ao Resumo não relê as contas', async () => {
    comPlanilhaAtiva()
    renderProtectedRoutesAt('/resumo')
    expect(contasFalsas.montagens).toBe(1)

    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    fireEvent.click(screen.getByRole('link', { name: /Conta ou compra/ }))

    // saída da tela (0,2 s) antes de a nova entrar
    expect(
      await screen.findByRole('heading', { name: 'Nova conta' }, { timeout: 3000 }),
    ).toBeInTheDocument()
    // as telas de lançamento não têm a barra
    expect(screen.queryByRole('button', { name: 'Lançar' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))

    expect(
      await screen.findByRole('heading', { name: 'Resumo' }, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(contasFalsas.montagens).toBe(1)
  })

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

  it('com planilha ativa / vai para /resumo', () => {
    comPlanilhaAtiva()

    renderProtectedRoutesAt('/')

    expect(screen.getByRole('heading', { name: 'Resumo' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Resumo' })).toHaveAttribute('aria-current', 'page')
  })

  it('com planilha ativa, caminho desconhecido vai para /resumo', () => {
    comPlanilhaAtiva()

    renderProtectedRoutesAt('/nao-existe')

    expect(screen.getByRole('heading', { name: 'Resumo' })).toBeInTheDocument()
  })

  it('/teste não existe mais', () => {
    comPlanilhaAtiva()

    renderProtectedRoutesAt('/teste')

    expect(screen.queryByRole('heading', { name: 'Teste' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Resumo' })).toBeInTheDocument()
  })

  it.each([
    ['/contas', 'Contas'],
    ['/cartoes', 'Cartões'],
  ])('com planilha ativa, %s mostra a aba %s', (rota, nome) => {
    comPlanilhaAtiva()

    renderProtectedRoutesAt(rota)

    expect(screen.getByRole('heading', { name: nome })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: nome })).toHaveAttribute('aria-current', 'page')
  })

  it('as telas das contas têm a barra com o + e o aviso de desfazer em volta', () => {
    comPlanilhaAtiva()

    renderProtectedRoutesAt('/resumo')

    expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lançar' })).toBeInTheDocument()
    expect(screen.getByTestId('aviso-desfazer')).toContainElement(
      screen.getByRole('heading', { name: 'Resumo' }),
    )
    expect(screen.getByTestId('contas-provider')).toContainElement(
      screen.getByTestId('aviso-desfazer'),
    )
  })

  it('/planilha não tem a barra de navegação', () => {
    comPlanilhaAtiva()

    renderProtectedRoutesAt('/planilha')

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('contas carregando mostra o carregamento', () => {
    comPlanilhaAtiva()
    contasFalsas.status = 'loading'

    renderProtectedRoutesAt('/resumo')

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Resumo' })).not.toBeInTheDocument()
  })

  it('falha ao ler mostra a mensagem e Tentar de novo chama recarregar', () => {
    comPlanilhaAtiva()
    contasFalsas.status = 'error'

    renderProtectedRoutesAt('/resumo')

    expect(screen.getByText('Não deu para carregar as contas.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Resumo' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(contasFalsas.recarregar).toHaveBeenCalledTimes(1)
  })

  it('com planilha ativa, /ajustes mostra a tela de ajustes', () => {
    const file: AppFile = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(useSpreadsheet).mockReturnValue(
      makeSpreadsheetValue({ status: 'ready', active: file, candidates: [file] }),
    )

    renderProtectedRoutesAt('/ajustes')

    expect(screen.getByRole('heading', { name: 'Ajustes' })).toBeInTheDocument()
  })

  it('com planilha ativa, as telas de dívidas e de pessoas têm rota', () => {
    const file: AppFile = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(useSpreadsheet).mockReturnValue(
      makeSpreadsheetValue({ status: 'ready', active: file, candidates: [file] }),
    )

    const { unmount } = renderProtectedRoutesAt('/lancar/divida')
    expect(screen.getByRole('heading', { name: 'Nova dívida' })).toBeInTheDocument()
    unmount()

    const pessoas = renderProtectedRoutesAt('/ajustes/pessoas')
    expect(screen.getByRole('heading', { name: 'Pessoas' })).toBeInTheDocument()
    pessoas.unmount()

    renderProtectedRoutesAt(`/dividas/${encodeURIComponent('p-1:devemos:a@x.com')}`)
    expect(screen.getByText('Dívida não encontrada.')).toBeInTheDocument()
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
