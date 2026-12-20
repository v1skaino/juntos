import { fireEvent, render, screen, waitFor, type RenderResult } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { CategoriasPage } from '@/app/protected/ajustes/categorias/page'
import { AvisoDesfazerProvider } from '@/shared/components/contas/aviso-desfazer'
import {
  ContasContext,
  type AcoesContas,
  type ContasContextValue,
} from '@/shared/contexts/contas/context'
import { SessionContext } from '@/shared/contexts/session/context'
import { SessionStatus } from '@/shared/contexts/session/types'
import type { DadosContas } from '@/shared/domain/contas/types'
import { dadosVazios, umaCategoria } from '@/test/shared/domain/contas/dados-de-teste'

// `CategoriasPage` chama `useAvisoDesfazer()` ao apagar: diferente de
// `renderComContas` (sem o provider), este helper local monta também o
// `AvisoDesfazerProvider`, igual a `ContasRoutes` monta de verdade.
function renderCategorias(
  opcoes: { dados?: Partial<DadosContas>; acoes?: Partial<AcoesContas> } = {},
): RenderResult {
  const salvarCategoria = vi.fn().mockResolvedValue(undefined)
  const valorSessao = {
    status: SessionStatus.SignedIn,
    user: { email: 'lucas@x.com', name: 'Lucas' },
    signIn: vi.fn(),
    reconnect: vi.fn(),
    signOut: vi.fn(),
    getAccessToken: () => 'tok',
    redirectError: null,
  }

  const valorContas: ContasContextValue = {
    status: 'ready',
    dados: dadosVazios(opcoes.dados),
    error: null,
    recarregar: vi.fn(),
    desfazer: vi.fn(),
    acoes: { salvarCategoria, ...opcoes.acoes } as unknown as AcoesContas,
  }

  return render(
    <MemoryRouter>
      <SessionContext.Provider value={valorSessao}>
        <ContasContext.Provider value={valorContas}>
          <AvisoDesfazerProvider>
            <CategoriasPage />
          </AvisoDesfazerProvider>
        </ContasContext.Provider>
      </SessionContext.Provider>
    </MemoryRouter>,
  )
}

describe('CategoriasPage', () => {
  it('volta para os Ajustes e lista as categorias de gasto por padrão', () => {
    renderCategorias({
      dados: { categorias: [umaCategoria({ id: 'c1', nome: 'Mercado', tipo: 'gasto' })] },
    })

    expect(screen.getByRole('heading', { name: 'Categorias' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/ajustes')
    expect(screen.getByDisplayValue('Mercado')).toBeInTheDocument()
  })

  it('trocar para a aba Entrada mostra só as categorias de entrada', () => {
    renderCategorias({
      dados: {
        categorias: [
          umaCategoria({ id: 'c1', nome: 'Mercado', tipo: 'gasto' }),
          umaCategoria({ id: 'c2', nome: 'Salário', tipo: 'entrada' }),
        ],
      },
    })

    expect(screen.queryByDisplayValue('Salário')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Entrada' }))

    expect(screen.getByDisplayValue('Salário')).toBeInTheDocument()
    expect(screen.queryByDisplayValue('Mercado')).not.toBeInTheDocument()
  })

  it('criar uma categoria nova chama salvarCategoria com o tipo da aba atual', async () => {
    const salvarCategoria = vi.fn().mockResolvedValue(undefined)
    renderCategorias({ acoes: { salvarCategoria } })

    fireEvent.change(screen.getByLabelText('Nova categoria'), { target: { value: 'Academia' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))

    await waitFor(() =>
      expect(salvarCategoria).toHaveBeenCalledWith({
        nome: 'Academia',
        tipo: 'gasto',
        escondida: false,
      }),
    )
    expect(screen.getByLabelText('Nova categoria')).toHaveValue('')
  })

  it('renomear uma categoria chama salvarCategoria com o nome novo', async () => {
    const salvarCategoria = vi.fn().mockResolvedValue(undefined)
    const categoria = umaCategoria({ id: 'c1', nome: 'Mercado', tipo: 'gasto' })
    renderCategorias({ dados: { categorias: [categoria] }, acoes: { salvarCategoria } })

    const campo = screen.getByDisplayValue('Mercado')
    fireEvent.change(campo, { target: { value: 'Supermercado' } })
    fireEvent.blur(campo)

    await waitFor(() =>
      expect(salvarCategoria).toHaveBeenCalledWith({ ...categoria, nome: 'Supermercado' }),
    )
  })

  it('esconder uma categoria chama salvarCategoria com escondida true', async () => {
    const salvarCategoria = vi.fn().mockResolvedValue(undefined)
    const categoria = umaCategoria({ id: 'c1', nome: 'Mercado', tipo: 'gasto', escondida: false })
    renderCategorias({ dados: { categorias: [categoria] }, acoes: { salvarCategoria } })

    fireEvent.click(screen.getByRole('button', { name: 'Esconder' }))

    await waitFor(() =>
      expect(salvarCategoria).toHaveBeenCalledWith({ ...categoria, escondida: true }),
    )
  })

  it('apagar uma categoria em uso mostra a mensagem do domínio', async () => {
    const salvarCategoria = vi
      .fn()
      .mockRejectedValue(new Error('Essa categoria está em uso. Esconda em vez de apagar.'))
    const categoria = umaCategoria({ id: 'c1', nome: 'Mercado', tipo: 'gasto' })
    renderCategorias({ dados: { categorias: [categoria] }, acoes: { salvarCategoria } })

    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    const botoesApagar = screen.getAllByRole('button', { name: 'Apagar' })
    fireEvent.click(botoesApagar[botoesApagar.length - 1])

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Essa categoria está em uso. Esconda em vez de apagar.',
    )
  })

  it('apagar uma categoria sem uso confirma e avisa com Desfazer', async () => {
    const salvarCategoria = vi.fn().mockResolvedValue(undefined)
    const categoria = umaCategoria({ id: 'c1', nome: 'Mercado', tipo: 'gasto' })
    renderCategorias({ dados: { categorias: [categoria] }, acoes: { salvarCategoria } })

    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    const botoesApagar = screen.getAllByRole('button', { name: 'Apagar' })
    fireEvent.click(botoesApagar[botoesApagar.length - 1])

    await waitFor(() => expect(salvarCategoria).toHaveBeenCalled())
    expect(await screen.findByText(/Desfazer/)).toBeInTheDocument()
  })
})
