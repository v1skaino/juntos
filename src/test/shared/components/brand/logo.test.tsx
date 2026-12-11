import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Logo } from '@/shared/components/brand/logo'

describe('Logo', () => {
  it('logo escreve junto$ em minúsculo', () => {
    render(<Logo />)

    expect(screen.getByText('junto$')).toBeInTheDocument()
  })

  it('tone padrão aplica text-marinho', () => {
    render(<Logo />)

    expect(screen.getByText('junto$')).toHaveClass('text-marinho')
  })

  it('tone branco aplica text-white', () => {
    render(<Logo tone="branco" />)

    expect(screen.getByText('junto$')).toHaveClass('text-white')
  })
})
