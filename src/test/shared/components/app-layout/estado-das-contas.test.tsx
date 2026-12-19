import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EstadoDasContas } from '@/shared/components/app-layout/estado-das-contas'
import {
  ContasContext,
  type AcoesContas,
  type ContasContextValue,
  type ContasStatus,
} from '@/shared/contexts/contas/context'

function renderEstado(status: ContasStatus, recarregar = vi.fn().mockResolvedValue(undefined)) {
  const valor: ContasContextValue = {
    status,
    dados: null,
    error: status === 'error' ? 'falhou' : null,
    recarregar,
    acoes: {} as AcoesContas,
    desfazer: vi.fn(),
  }
  render(
    <ContasContext.Provider value={valor}>
      <EstadoDasContas>
        <p>Tela das contas</p>
      </EstadoDasContas>
    </ContasContext.Provider>,
  )
  return recarregar
}

describe('EstadoDasContas', () => {
  it('contas carregando mostra o carregamento', () => {
    renderEstado('loading')

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByText('Tela das contas')).not.toBeInTheDocument()
  })

  it('falha ao ler mostra a mensagem e Tentar de novo chama recarregar', () => {
    const recarregar = renderEstado('error')

    expect(screen.getByText('Não deu para carregar as contas.')).toBeInTheDocument()
    expect(screen.queryByText('Tela das contas')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(recarregar).toHaveBeenCalledTimes(1)
  })

  it('com as contas prontas mostra a tela', () => {
    renderEstado('ready')

    expect(screen.getByText('Tela das contas')).toBeInTheDocument()
  })
})
