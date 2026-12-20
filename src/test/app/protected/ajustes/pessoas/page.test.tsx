import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PessoasPage } from '@/app/protected/ajustes/pessoas/page'
import type { AcoesContas } from '@/shared/contexts/contas/context'
import type { DadosContas } from '@/shared/domain/contas/types'
import { useCena } from '@/shared/hooks/use-cena'
import { renderComContas } from '@/test/helpers/render-com-contas'
import { umaPessoa } from '@/test/shared/domain/contas/dados-de-teste'

vi.mock('@/shared/hooks/use-cena', () => ({ useCena: vi.fn() }))

const mae = umaPessoa({ id: 'p-mae', nome: 'Mãe da Yasmin' })
const pai = umaPessoa({ id: 'p-pai', nome: 'Pai' })
const apagada = umaPessoa({ id: 'p-velha', nome: 'Vizinho', apagadoEm: '2026-12-01' })

function renderPessoas(acoes: Partial<AcoesContas> = {}, dados: Partial<DadosContas> = {}) {
  return renderComContas(<PessoasPage />, {
    dados: { pessoas: [pai, mae, apagada], ...dados },
    acoes,
    rota: '/ajustes/pessoas',
  })
}

describe('PessoasPage', () => {
  it('lista as pessoas ativas', () => {
    renderPessoas()
    expect(useCena).toHaveBeenCalledWith('topo')
    expect(screen.getByRole('heading', { name: 'Pessoas' })).toBeInTheDocument()
    expect(screen.getByText('Mãe da Yasmin')).toBeInTheDocument()
    expect(screen.getByText('Pai')).toBeInTheDocument()
    expect(screen.queryByText('Vizinho')).not.toBeInTheDocument()
  })

  it('pessoas: renomear', async () => {
    const salvarPessoa = vi.fn().mockResolvedValue(undefined)
    renderPessoas({ salvarPessoa })
    fireEvent.click(screen.getByRole('button', { name: 'Renomear Pai' }))
    fireEvent.change(screen.getByLabelText('Novo nome de Pai'), {
      target: { value: '  Seu  João ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(salvarPessoa).toHaveBeenCalledWith({ ...pai, nome: 'Seu João' }))
    await waitFor(() => expect(screen.queryByLabelText('Novo nome de Pai')).not.toBeInTheDocument())
  })

  it('renomear para o nome de outra pessoa é recusado', async () => {
    const salvarPessoa = vi.fn()
    renderPessoas({ salvarPessoa })
    fireEvent.click(screen.getByRole('button', { name: 'Renomear Pai' }))
    fireEvent.change(screen.getByLabelText('Novo nome de Pai'), {
      target: { value: 'mae da yasmin' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Já existe uma pessoa com esse nome.',
    )
    expect(salvarPessoa).not.toHaveBeenCalled()
  })

  it('não deixa criar duplicada (sem acento e sem caixa)', async () => {
    const salvarPessoa = vi.fn()
    renderPessoas({ salvarPessoa })
    fireEvent.change(screen.getByLabelText('Nome da pessoa'), {
      target: { value: '  MAE da  Yasmin ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Já existe uma pessoa com esse nome.',
    )
    expect(salvarPessoa).not.toHaveBeenCalled()
  })

  it('cria uma pessoa nova (nome de uma apagada pode ser reusado)', async () => {
    const salvarPessoa = vi.fn().mockResolvedValue(undefined)
    renderPessoas({ salvarPessoa })
    fireEvent.change(screen.getByLabelText('Nome da pessoa'), { target: { value: 'Vizinho' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    await waitFor(() => expect(salvarPessoa).toHaveBeenCalledWith({ nome: 'Vizinho' }))
    await waitFor(() => expect(screen.getByLabelText('Nome da pessoa')).toHaveValue(''))
  })

  it('nome vazio é recusado', async () => {
    renderPessoas()
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Digite um nome.')
  })

  it('sem pessoas mostra o convite para cadastrar', () => {
    renderPessoas({}, { pessoas: [] })
    expect(screen.getByText(/Nenhuma pessoa cadastrada/)).toBeInTheDocument()
  })
})
