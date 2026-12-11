import { describe, expect, it } from 'vitest'
import { cn } from '@/shared/utils/cn'

describe('cn', () => {
  it('cn junta classes e resolve conflito do Tailwind', () => {
    expect(cn('p-2', false && 'hidden', 'p-4')).toBe('p-4')
  })
})
