import { describe, expect, it } from 'vitest'
import { resolveStoredToken } from '@/shared/service/auth/resolve-stored-token'

const NOW = 1_700_000_000_000

describe('resolveStoredToken', () => {
  it('devolve null para texto vazio', () => {
    expect(resolveStoredToken('', NOW)).toBeNull()
  })

  it('devolve null quando raw é null', () => {
    expect(resolveStoredToken(null, NOW)).toBeNull()
  })

  it('devolve null para JSON inválido', () => {
    expect(resolveStoredToken('{invalido', NOW)).toBeNull()
  })

  it('devolve null para token vencido', () => {
    const raw = JSON.stringify({ accessToken: 'a', expiresAt: NOW - 1000, scope: 's' })

    expect(resolveStoredToken(raw, NOW)).toBeNull()
  })

  it('devolve null quando faltam 59 segundos para vencer', () => {
    const raw = JSON.stringify({ accessToken: 'a', expiresAt: NOW + 59_000, scope: 's' })

    expect(resolveStoredToken(raw, NOW)).toBeNull()
  })

  it('devolve o token quando faltam 61 segundos para vencer', () => {
    const token = { accessToken: 'a', expiresAt: NOW + 61_000, scope: 's' }

    expect(resolveStoredToken(JSON.stringify(token), NOW)).toEqual(token)
  })
})
