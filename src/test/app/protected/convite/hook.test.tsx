import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useConvitePage } from '@/app/protected/convite/hook'
import { GoogleApiError } from '@/shared/service/google-api-error'

const shareWith = vi.fn()
const active = { id: 'file-1', name: 'Junto$', ownedByMe: true, modifiedTime: '2026-01-01' }

vi.mock('@/shared/service/drive/service', () => ({
  driveService: { shareWith: (...args: unknown[]) => shareWith(...args) },
}))

vi.mock('@/shared/hooks/use-spreadsheet', () => ({
  useSpreadsheet: () => ({ active }),
}))

// Componente mínimo que só existe para exercitar o hook através de um
// formulário real (necessário porque `react-hook-form` registra os campos no
// DOM via `ref`).
function Harness() {
  const { register, onSubmit, emailError, submitError, successMessage, isSubmitting } =
    useConvitePage()

  return (
    <form onSubmit={onSubmit} noValidate>
      <label htmlFor="email">E-mail</label>
      <input id="email" type="email" {...register('email')} />
      {emailError && <p role="alert">{emailError}</p>}
      {submitError && <p role="alert">{submitError}</p>}
      {successMessage && <p>{successMessage}</p>}
      <button type="submit" disabled={isSubmitting}>
        Convidar
      </button>
    </form>
  )
}

describe('useConvitePage', () => {
  beforeEach(() => {
    shareWith.mockReset()
  })

  it('convite com erro mantém o e-mail digitado e mostra a mensagem abaixo do campo', async () => {
    shareWith.mockRejectedValueOnce(new GoogleApiError('erro cru', 'forbidden', 403))

    render(<Harness />)

    const input = screen.getByLabelText('E-mail')
    fireEvent.change(input, { target: { value: 'pessoa@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Convidar' }))

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Você não tem permissão para convidar pessoas nessa planilha.',
      ),
    )

    expect(input).toHaveValue('pessoa@example.com')
    expect(shareWith).toHaveBeenCalledWith('file-1', 'pessoa@example.com')
  })

  it('convite com sucesso limpa o campo e mostra a mensagem de sucesso', async () => {
    shareWith.mockResolvedValueOnce(undefined)

    render(<Harness />)

    const input = screen.getByLabelText('E-mail')
    fireEvent.change(input, { target: { value: 'pessoa@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Convidar' }))

    await waitFor(() =>
      expect(screen.getByText('Convite enviado para pessoa@example.com')).toBeInTheDocument(),
    )

    expect(input).toHaveValue('')
  })

  it('schema recusa e-mail inválido antes de chamar o driveService', async () => {
    render(<Harness />)

    const input = screen.getByLabelText('E-mail')
    fireEvent.change(input, { target: { value: 'não é um e-mail' } })
    fireEvent.click(screen.getByRole('button', { name: 'Convidar' }))

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Digite um e-mail válido'),
    )

    expect(shareWith).not.toHaveBeenCalled()
  })

  it('convite mostra erro e depois limpa a mensagem ao tentar de novo', async () => {
    shareWith.mockRejectedValueOnce(new Error('falhou'))
    shareWith.mockResolvedValueOnce(undefined)

    render(<Harness />)

    const input = screen.getByLabelText('E-mail')
    fireEvent.change(input, { target: { value: 'pessoa@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Convidar' }))

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('falhou'))

    fireEvent.change(input, { target: { value: 'pessoa@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Convidar' }))

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })
})
