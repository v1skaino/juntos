import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AppLayout } from '@/shared/components/app-layout/app-layout'
import { SessionStatus } from '@/shared/contexts/session/types'

vi.mock('@/shared/hooks/use-session', () => ({
  useSession: () => ({
    status: SessionStatus.SignedIn,
    user: { email: 'a@x.com', name: 'Ana' },
    signOut: vi.fn(),
  }),
}))

function renderAppLayout(initialEntry = '/teste') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/teste" element={<p>Conteúdo</p>} />
          <Route path="/ajustes" element={<p>Ajustes conteúdo</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('AppLayout', () => {
  it('mostra a barra inferior com Contas e Ajustes, e o conteúdo da rota', () => {
    renderAppLayout()

    expect(screen.getByRole('link', { name: 'Contas' })).toHaveAttribute('href', '/teste')
    expect(screen.getByRole('link', { name: 'Ajustes' })).toHaveAttribute('href', '/ajustes')
    expect(screen.getByText('Conteúdo')).toBeInTheDocument()
  })

  it('não mostra mais os links antigos (agora vivem em Ajustes)', () => {
    renderAppLayout()

    expect(screen.queryByRole('link', { name: 'Convidar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Trocar planilha' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sair' })).not.toBeInTheDocument()
  })

  it('a aba ativa (Ajustes) fica marcada', () => {
    renderAppLayout('/ajustes')

    expect(screen.getByRole('link', { name: 'Ajustes' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Contas' })).not.toHaveAttribute('aria-current')
  })
})
