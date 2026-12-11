import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppLayout } from '@/shared/components/app-layout/app-layout'
import { SessionStatus } from '@/shared/contexts/session/types'

const signOut = vi.fn()

vi.mock('@/shared/hooks/use-session', () => ({
  useSession: () => ({
    status: SessionStatus.SignedIn,
    user: { email: 'a@x.com', name: 'Ana' },
    signOut,
  }),
}))

function renderAppLayout() {
  return render(
    <MemoryRouter initialEntries={['/teste']}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/teste" element={<p>Conteúdo</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('AppLayout', () => {
  beforeEach(() => {
    signOut.mockReset()
  })

  it('mostra o nome do usuário logado e os links de navegação', () => {
    renderAppLayout()

    expect(screen.getByText('Ana')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Teste' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Convidar' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Trocar planilha' })).toBeInTheDocument()
    expect(screen.getByText('Conteúdo')).toBeInTheDocument()
  })

  it('os links de navegação apontam para as rotas certas', () => {
    renderAppLayout()

    expect(screen.getByRole('link', { name: 'Teste' })).toHaveAttribute('href', '/teste')
    expect(screen.getByRole('link', { name: 'Convidar' })).toHaveAttribute('href', '/convite')
    expect(screen.getByRole('link', { name: 'Trocar planilha' })).toHaveAttribute(
      'href',
      '/planilha',
    )
  })

  it('Sair chama signOut', () => {
    renderAppLayout()

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }))

    expect(signOut).toHaveBeenCalledTimes(1)
  })
})
