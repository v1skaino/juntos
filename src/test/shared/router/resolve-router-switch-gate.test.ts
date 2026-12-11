import { describe, expect, it } from 'vitest'
import { SessionStatus } from '@/shared/contexts/session/types'
import { resolveRouterSwitchGate } from '@/shared/router/resolve-router-switch-gate'

describe('resolveRouterSwitchGate', () => {
  it('gate mostra loader carregando, rotas públicas deslogado e rotas protegidas logado ou expirado', () => {
    expect(resolveRouterSwitchGate(SessionStatus.Loading)).toBe('loader')
    expect(resolveRouterSwitchGate(SessionStatus.SignedOut)).toBe('common')
    expect(resolveRouterSwitchGate(SessionStatus.SignedIn)).toBe('protected')
    expect(resolveRouterSwitchGate(SessionStatus.Expired)).toBe('protected')
  })
})
