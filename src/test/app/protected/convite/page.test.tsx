import { fireEvent, render, screen } from '@testing-library/react'
import type { UseFormRegister } from 'react-hook-form'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConvitePage } from '@/app/protected/convite/page'
import type { InviteFormValues } from '@/app/protected/convite/schema'
import { useCena } from '@/shared/hooks/use-cena'
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion'

const { navigateMock } = vi.hoisted(() => ({ navigateMock: vi.fn() }))

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigateMock }
})

vi.mock('@/shared/hooks/use-cena', () => ({ useCena: vi.fn() }))
vi.mock('@/shared/hooks/use-reduced-motion', () => ({ useReducedMotion: vi.fn(() => true) }))
vi.mock('@/app/protected/convite/hook', () => ({ useConvitePage: vi.fn() }))

// Importado depois dos mocks para pegar a referência já mockada.
const { useConvitePage } = await import('@/app/protected/convite/hook')

function fakeRegister(): UseFormRegister<InviteFormValues> {
  return ((name: string) => ({
    name,
    onChange: vi.fn(),
    onBlur: vi.fn(),
    ref: vi.fn(),
  })) as unknown as UseFormRegister<InviteFormValues>
}

type HookOverrides = {
  emailError?: string
  submitError?: string | null
  successMessage?: string | null
  isSubmitting?: boolean
}

function mockHook(overrides: HookOverrides = {}) {
  vi.mocked(useConvitePage).mockReturnValue({
    register: fakeRegister(),
    onSubmit: vi.fn(async () => undefined),
    emailError: overrides.emailError,
    submitError: overrides.submitError ?? null,
    successMessage: overrides.successMessage ?? null,
    isSubmitting: overrides.isSubmitting ?? false,
  })
}

function renderPage(state?: { aposCriar?: boolean }) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/convite', state: state ?? null }]}>
      <ConvitePage />
    </MemoryRouter>,
  )
}

const PASSOS = [
  'A pessoa recebe um e-mail do Google avisando que você compartilhou a planilha.',
  'Ela abre o junto$, entra com o Google e toca em "Já recebi um convite".',
  'Pronto: vocês dois veem e marcam as mesmas contas.',
]

describe('ConvitePage', () => {
  beforeEach(() => {
    navigateMock.mockReset()
    vi.mocked(useCena).mockReset()
    vi.mocked(useReducedMotion).mockReset().mockReturnValue(true)
    mockHook()
  })

  it('declara a pose topo das ondas', () => {
    renderPage()

    expect(useCena).toHaveBeenCalledWith('topo')
  })

  it('mostra o passo a passo com os 3 passos do protótipo', () => {
    renderPage()

    for (const passo of PASSOS) {
      expect(screen.getByText(passo)).toBeInTheDocument()
    }
  })

  it('Convidar depois leva para a tela inicial do app', () => {
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'Convidar depois' }))

    expect(navigateMock).toHaveBeenCalledWith('/resumo')
  })

  it('mostra o botão de voltar quando não veio da criação da planilha', () => {
    renderPage({ aposCriar: false })

    expect(screen.getByRole('button', { name: 'Voltar' })).toBeInTheDocument()
  })

  it('não mostra o botão de voltar quando veio da criação da planilha', () => {
    renderPage({ aposCriar: true })

    expect(screen.queryByRole('button', { name: 'Voltar' })).not.toBeInTheDocument()
  })

  it('voltar devolve para a tela anterior', () => {
    renderPage({ aposCriar: false })

    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))

    expect(navigateMock).toHaveBeenCalledWith(-1)
  })

  it('convite enviado mostra a mensagem e o botão Continuar', () => {
    mockHook({ successMessage: 'Convite enviado para pessoa@gmail.com' })

    renderPage()

    expect(screen.getByText('Convite enviado para pessoa@gmail.com')).toBeInTheDocument()
    expect(screen.queryByLabelText('E-mail do Google da pessoa')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(navigateMock).toHaveBeenCalledWith('/resumo')
  })

  it('liga o campo de e-mail ao erro com aria-describedby', () => {
    mockHook({ emailError: 'Digite um e-mail válido' })

    renderPage()

    const input = screen.getByLabelText('E-mail do Google da pessoa')
    const erro = screen.getByRole('alert')

    expect(erro).toHaveTextContent('Digite um e-mail válido')
    expect(input).toHaveAttribute('aria-describedby', erro.id)
  })

  it('sem erro, o campo de e-mail não tem aria-describedby', () => {
    renderPage()

    expect(screen.getByLabelText('E-mail do Google da pessoa')).not.toHaveAttribute(
      'aria-describedby',
    )
  })

  it('com movimento reduzido, não aplica classes de transição de entrada', () => {
    vi.mocked(useReducedMotion).mockReturnValue(true)

    renderPage()

    const bloco = screen.getByText('O que acontece depois').closest('div')

    expect(bloco?.className ?? '').not.toMatch(/transition|opacity-0/)
  })
})
