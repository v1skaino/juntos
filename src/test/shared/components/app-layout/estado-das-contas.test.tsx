import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { EstadoDasContas } from '@/shared/components/app-layout/estado-das-contas'
import {
  ContasContext,
  type AcoesContas,
  type ContasContextValue,
  type ContasStatus,
} from '@/shared/contexts/contas/context'
import { SessionContext } from '@/shared/contexts/session/context'
import { SessionStatus, type SessionContextValue } from '@/shared/contexts/session/types'

function renderEstado(status: ContasStatus) {
  const recarregar = vi.fn().mockResolvedValue(undefined)
  const signOut = vi.fn()
  const sessao: SessionContextValue = {
    status: SessionStatus.SignedIn,
    user: { email: 'a@a.com', name: 'A' },
    signIn: vi.fn(),
    reconnect: vi.fn(),
    signOut,
    getAccessToken: () => 'tok',
    redirectError: null,
  }
  const contas: ContasContextValue = {
    status,
    dados: null,
    error: status === 'error' ? 'falhou' : null,
    recarregar,
    acoes: {} as AcoesContas,
    desfazer: vi.fn(),
  }
  render(
    <SessionContext.Provider value={sessao}>
      <ContasContext.Provider value={contas}>
        <MemoryRouter initialEntries={['/resumo']}>
          <Routes>
            <Route
              path="/resumo"
              element={
                <EstadoDasContas>
                  <p>Tela das contas</p>
                </EstadoDasContas>
              }
            />
            <Route path="/planilha" element={<p>Tela da planilha</p>} />
          </Routes>
        </MemoryRouter>
      </ContasContext.Provider>
    </SessionContext.Provider>,
  )
  return { recarregar, signOut }
}

describe('EstadoDasContas', () => {
  it('contas carregando mostra o carregamento', () => {
    renderEstado('loading')

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByText('Tela das contas')).not.toBeInTheDocument()
  })

  it('falha ao ler mostra a mensagem e Tentar de novo chama recarregar', () => {
    const { recarregar } = renderEstado('error')

    expect(screen.getByText('Não deu para carregar as contas.')).toBeInTheDocument()
    expect(screen.queryByText('Tela das contas')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(recarregar).toHaveBeenCalledTimes(1)
  })

  it('na falha, os botões aparecem na ordem: Tentar de novo, Trocar de planilha, Sair da conta', () => {
    renderEstado('error')

    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Tentar de novo',
      'Trocar de planilha',
      'Sair da conta',
    ])
  })

  it('na falha, Trocar de planilha leva para /planilha', () => {
    renderEstado('error')

    fireEvent.click(screen.getByRole('button', { name: 'Trocar de planilha' }))

    expect(screen.getByText('Tela da planilha')).toBeInTheDocument()
  })

  it('na falha, Sair da conta chama signOut', () => {
    const { signOut } = renderEstado('error')

    fireEvent.click(screen.getByRole('button', { name: 'Sair da conta' }))

    expect(signOut).toHaveBeenCalledTimes(1)
  })

  it('com as contas prontas mostra a tela', () => {
    renderEstado('ready')

    expect(screen.getByText('Tela das contas')).toBeInTheDocument()
  })
})
