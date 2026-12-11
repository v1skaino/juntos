import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CenaProvider } from '@/shared/contexts/cena/cena-provider'
import { useCena } from '@/shared/hooks/use-cena'

function Pagina() {
  useCena('topo')
  return null
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useCena', () => {
  it('fora do CenaProvider não quebra e avisa no console em desenvolvimento', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    expect(() => render(<Pagina />)).not.toThrow()
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('CenaProvider'))
  })

  it('dentro do CenaProvider não avisa', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    render(
      <CenaProvider>
        <Pagina />
      </CenaProvider>,
    )

    expect(aviso).not.toHaveBeenCalled()
  })
})
