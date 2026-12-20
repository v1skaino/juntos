import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { useVoltar } from '@/shared/hooks/use-voltar'

function Formulario() {
  const voltar = useVoltar('/padrao')
  return (
    <button type="button" onClick={voltar}>
      Voltar
    </button>
  )
}

function Lista() {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate('/form')}>
      Abrir
    </button>
  )
}

function rotas() {
  return (
    <Routes>
      <Route path="/lista" element={<Lista />} />
      <Route path="/form" element={<Formulario />} />
      <Route path="/padrao" element={<p>Tela padrão</p>} />
      <Route path="/quem-abriu" element={<p>Quem abriu</p>} />
    </Routes>
  )
}

describe('useVoltar', () => {
  it('aberto direto (sem histórico) vai para o padrão', () => {
    render(<MemoryRouter initialEntries={['/form']}>{rotas()}</MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.getByText('Tela padrão')).toBeInTheDocument()
  })

  it('com histórico volta para a tela anterior', () => {
    render(<MemoryRouter initialEntries={['/lista']}>{rotas()}</MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.getByRole('button', { name: 'Abrir' })).toBeInTheDocument()
  })

  it('com voltarPara no state vai para lá', () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: '/form', state: { voltarPara: '/quem-abriu' } }]}>
        {rotas()}
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.getByText('Quem abriu')).toBeInTheDocument()
  })
})
