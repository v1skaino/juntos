import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Ondas } from '@/shared/components/brand/ondas'
import { BRAND_COLORS } from '@/shared/config/brand/colors'

describe('Ondas', () => {
  it('ondas desenham quatro camadas na ordem do manual', () => {
    const { container } = render(<Ondas />)

    const paths = container.querySelectorAll('path')

    expect(paths).toHaveLength(4)
    expect(Array.from(paths).map((path) => path.getAttribute('fill'))).toEqual([
      BRAND_COLORS.coral4,
      BRAND_COLORS.coral3,
      BRAND_COLORS.coral2,
      BRAND_COLORS.coral1,
    ])
  })

  it('ondas é decorativo e some para leitor de tela', () => {
    const { container } = render(<Ondas />)

    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })
})
