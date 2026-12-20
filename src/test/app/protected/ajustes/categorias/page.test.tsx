import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CategoriasPage } from '@/app/protected/ajustes/categorias/page'
import { renderComContas } from '@/test/helpers/render-com-contas'
import { umaCategoria } from '@/test/shared/domain/contas/dados-de-teste'

describe('CategoriasPage', () => {
  it('volta para os Ajustes e lista as categorias de gasto por padrão', () => {
    renderComContas(<CategoriasPage />, {
      dados: { categorias: [umaCategoria({ id: 'c1', nome: 'Mercado', tipo: 'gasto' })] },
    })

    expect(screen.getByRole('heading', { name: 'Categorias' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/ajustes')
    expect(screen.getByDisplayValue('Mercado')).toBeInTheDocument()
  })

  it('trocar para a aba Entrada mostra só as categorias de entrada', () => {
    renderComContas(<CategoriasPage />, {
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
    renderComContas(<CategoriasPage />, { acoes: { salvarCategoria } })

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
    renderComContas(<CategoriasPage />, {
      dados: { categorias: [categoria] },
      acoes: { salvarCategoria },
    })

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
    renderComContas(<CategoriasPage />, {
      dados: { categorias: [categoria] },
      acoes: { salvarCategoria },
    })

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
    renderComContas(<CategoriasPage />, {
      dados: { categorias: [categoria] },
      acoes: { salvarCategoria },
    })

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
    renderComContas(<CategoriasPage />, {
      dados: { categorias: [categoria] },
      acoes: { salvarCategoria },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    const botoesApagar = screen.getAllByRole('button', { name: 'Apagar' })
    fireEvent.click(botoesApagar[botoesApagar.length - 1])

    await waitFor(() => expect(salvarCategoria).toHaveBeenCalled())
    expect(await screen.findByText(/Desfazer/)).toBeInTheDocument()
  })
})
