import { describe, expect, it } from 'vitest'
import { inviteSchema } from '@/app/protected/convite/schema'

describe('inviteSchema', () => {
  it('schema recusa e-mail inválido com a mensagem em português', () => {
    const result = inviteSchema.safeParse({ email: 'não é um e-mail' })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe('Digite um e-mail válido')
    }
  })

  it('schema aceita um e-mail válido', () => {
    const result = inviteSchema.safeParse({ email: 'pessoa@example.com' })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.email).toBe('pessoa@example.com')
    }
  })
})
