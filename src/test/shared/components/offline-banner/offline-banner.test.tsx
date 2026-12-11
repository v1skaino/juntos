import { act, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OfflineBanner } from '@/shared/components/offline-banner/offline-banner'

describe('OfflineBanner', () => {
  it('aviso de sem internet aparece quando o navegador fica offline', () => {
    render(<OfflineBanner />)

    expect(
      screen.queryByText(
        'Sem internet. O Junto$ precisa de conexão para ler e salvar suas contas.',
      ),
    ).not.toBeInTheDocument()

    act(() => {
      window.dispatchEvent(new Event('offline'))
    })

    expect(
      screen.getByText('Sem internet. O Junto$ precisa de conexão para ler e salvar suas contas.'),
    ).toBeInTheDocument()
  })
})
