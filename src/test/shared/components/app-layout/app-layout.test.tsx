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

function renderAppLayout(initialEntry = '/planilha') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/planilha" element={<p>Conteúdo</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('AppLayout', () => {
  it('mostra o conteúdo da rota', () => {
    renderAppLayout()

    expect(screen.getByText('Conteúdo')).toBeInTheDocument()
  })

  it('não tem barra de navegação (ela só existe nas telas das contas)', () => {
    renderAppLayout()

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
