import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ReconnectBanner } from '@/shared/components/reconnect-banner/reconnect-banner'
import { SessionStatus } from '@/shared/contexts/session/types'
import { LoginError } from '@/shared/service/auth/login-error'

const reconnect = vi.fn()
let status: SessionStatus = SessionStatus.SignedIn

vi.mock('@/shared/hooks/use-session', () => ({
  useSession: () => ({ status, reconnect }),
}))

describe('ReconnectBanner', () => {
  beforeEach(() => {
    reconnect.mockReset()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  it('aviso de reconectar aparece só quando a sessão está expirada e chama reconnect ao tocar', () => {
    status = SessionStatus.SignedIn
    const { rerender } = render(<ReconnectBanner />)

    expect(screen.queryByRole('button', { name: /reconectar/i })).not.toBeInTheDocument()

    status = SessionStatus.Expired
    rerender(<ReconnectBanner />)

    const button = screen.getByRole('button', { name: /reconectar/i })
    fireEvent.click(button)

    expect(reconnect).toHaveBeenCalledTimes(1)
  })

  it('reconectar mostra o erro em português quando falha e limpa ao tentar de novo', async () => {
    status = SessionStatus.Expired
    reconnect.mockRejectedValueOnce(new Error('falhou'))
    reconnect.mockResolvedValueOnce(undefined)

    render(<ReconnectBanner />)
    const button = screen.getByRole('button', { name: /reconectar/i })

    fireEvent.click(button)

    await waitFor(() => {
      expect(
        screen.getByText('Não deu para entrar com o Google. Tente de novo.'),
      ).toBeInTheDocument()
    })

    fireEvent.click(button)

    expect(
      screen.queryByText('Não deu para entrar com o Google. Tente de novo.'),
    ).not.toBeInTheDocument()

    await waitFor(() => {
      expect(reconnect).toHaveBeenCalledTimes(2)
    })
  })

  it('voltar do Google sem terminar libera o Reconectar com a mensagem em português', async () => {
    status = SessionStatus.Expired
    reconnect.mockRejectedValueOnce(new LoginError('popup_closed'))

    render(<ReconnectBanner />)
    const button = screen.getByRole('button', { name: /reconectar/i })

    fireEvent.click(button)

    await waitFor(() => {
      expect(
        screen.getByText(
          'O login foi fechado antes de terminar. Toque em Entrar para tentar de novo.',
        ),
      ).toBeInTheDocument()
    })
    expect(button).not.toBeDisabled()
  })
})
