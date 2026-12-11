import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ReconnectBanner } from '@/shared/components/reconnect-banner/reconnect-banner'
import { SessionStatus } from '@/shared/contexts/session/types'

const reconnect = vi.fn()
let status: SessionStatus = SessionStatus.SignedIn

vi.mock('@/shared/hooks/use-session', () => ({
  useSession: () => ({ status, reconnect }),
}))

describe('ReconnectBanner', () => {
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
})
