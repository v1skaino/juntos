import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Ondas } from '@/shared/components/brand/ondas'

describe('Ondas', () => {
  it('ondas desenham quatro camadas na ordem do manual', () => {
    const { container } = render(<Ondas />)

    const paths = container.querySelectorAll('path')

    expect(paths).toHaveLength(4)
    expect(Array.from(paths).map((path) => path.style.fill)).toEqual([
      'var(--color-onda-4)',
      'var(--color-onda-3)',
      'var(--color-onda-2)',
      'var(--color-onda-1)',
    ])
  })

  it('ondas é decorativo e some para leitor de tela', () => {
    const { container } = render(<Ondas />)

    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })
})
