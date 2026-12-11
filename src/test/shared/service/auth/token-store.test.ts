import { afterEach, describe, expect, it } from 'vitest'
import { tokenStore } from '@/shared/service/auth/token-store'

const NOW = 1_700_000_000_000

describe('tokenStore', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  it('save seguido de load devolve o mesmo token', () => {
    const token = { accessToken: 'a', expiresAt: NOW + 3_600_000, scope: 's' }

    tokenStore.save(token)

    expect(tokenStore.load(NOW)).toEqual(token)
  })

  it('clear apaga o token salvo', () => {
    tokenStore.save({ accessToken: 'a', expiresAt: NOW + 3_600_000, scope: 's' })

    tokenStore.clear()

    expect(tokenStore.load(NOW)).toBeNull()
  })

  it('load devolve null quando não há token salvo', () => {
    expect(tokenStore.load(NOW)).toBeNull()
  })
})
