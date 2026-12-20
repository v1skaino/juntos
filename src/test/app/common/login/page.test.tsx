import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LoginPage } from '@/app/common/login/page'

const useLoginPageMock = vi.fn()
const useCenaMock = vi.fn()

vi.mock('@/app/common/login/hook', () => ({
  useLoginPage: () => useLoginPageMock(),
}))

vi.mock('@/shared/hooks/use-cena', () => ({
  useCena: (pose: string) => useCenaMock(pose),
}))

function mockLogin(overrides: Partial<ReturnType<typeof baseLogin>> = {}) {
  useLoginPageMock.mockReturnValue({ ...baseLogin(), ...overrides })
}

function baseLogin() {
  return {
    error: null as string | null,
    isSigningIn: false,
    handleSignIn: vi.fn(),
  }
}

afterEach(() => {
  vi.restoreAllMocks()
  useLoginPageMock.mockReset()
  useCenaMock.mockReset()
})

describe('LoginPage', () => {
  it('declara a pose login', () => {
    mockLogin()

    render(<LoginPage />)

    expect(useCenaMock).toHaveBeenCalledWith('login')
  })

  it('mostra junto$, a frase, o botão e a linha do Drive', () => {
    mockLogin()

    render(<LoginPage />)

    expect(screen.getByText('junto$')).toBeInTheDocument()
    expect(screen.getByText('Tudo o que vence, num lugar só. Para vocês dois.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Entrar com Google/ })).toBeInTheDocument()
    expect(screen.getByText('Suas contas ficam no seu Google Drive.')).toBeInTheDocument()
  })

  it('medidas do protótipo: topo 150 px, logo 58 px e frase 18 px', () => {
    mockLogin()

    render(<LoginPage />)

    expect(screen.getByRole('main')).toHaveClass('pt-[150px]')
    expect(screen.getByText('junto$')).toHaveClass('text-[58px]', 'leading-none')
    expect(screen.getByText('Tudo o que vence, num lugar só. Para vocês dois.')).toHaveClass(
      'text-[18px]',
    )
    expect(screen.getByRole('button', { name: /Entrar com Google/ })).toHaveClass('min-h-[54px]')
  })

  it('erro aparece abaixo do botão e a pose continua login', () => {
    mockLogin({ error: 'Não foi possível entrar com o Google' })

    render(<LoginPage />)

    const botao = screen.getByRole('button', { name: /Entrar com Google/ })
    const erro = screen.getByRole('alert')

    expect(erro).toHaveTextContent('Não foi possível entrar com o Google')
    expect(botao.compareDocumentPosition(erro) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(useCenaMock).toHaveBeenCalledWith('login')
  })

  it('enquanto entra, o botão some e aparece o indicador de carregamento', () => {
    mockLogin({ isSigningIn: true })

    render(<LoginPage />)

    expect(screen.queryByRole('button', { name: /Entrar com Google/ })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})
