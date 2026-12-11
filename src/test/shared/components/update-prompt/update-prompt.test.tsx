import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { UpdatePrompt } from '@/shared/components/update-prompt/update-prompt'

const updateServiceWorker = vi.fn()

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [true, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker,
  }),
}))

describe('UpdatePrompt', () => {
  it('aviso de nova versão aparece quando há atualização e recarrega ao tocar', () => {
    render(<UpdatePrompt />)

    expect(screen.getByText(/nova versão/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /atualizar/i }))

    expect(updateServiceWorker).toHaveBeenCalledWith(true)
  })
})
