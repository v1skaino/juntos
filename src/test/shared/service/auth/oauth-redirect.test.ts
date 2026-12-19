import { describe, expect, it } from 'vitest'
import {
  DRIVE_FILE_SCOPE,
  buildAuthorizationUrl,
  parseRedirectHash,
  resolveReturnUrl,
  toReturnPath,
} from '@/shared/service/auth/oauth-redirect'

const NOW = 1_700_000_000_000

describe('buildAuthorizationUrl', () => {
  it('monta a URL do Google com o fluxo implícito e só o escopo do Drive', () => {
    const url = new URL(
      buildAuthorizationUrl({
        clientId: 'cliente.apps.googleusercontent.com',
        redirectUri: 'https://v1skaino.github.io/juntos/',
        state: 'abc123',
      }),
    )

    expect(`${url.origin}${url.pathname}`).toBe('https://accounts.google.com/o/oauth2/v2/auth')
    expect(url.searchParams.get('client_id')).toBe('cliente.apps.googleusercontent.com')
    expect(url.searchParams.get('redirect_uri')).toBe('https://v1skaino.github.io/juntos/')
    expect(url.searchParams.get('response_type')).toBe('token')
    expect(url.searchParams.get('scope')).toBe(DRIVE_FILE_SCOPE)
    expect(url.searchParams.get('include_granted_scopes')).toBe('true')
    expect(url.searchParams.get('state')).toBe('abc123')
    expect(url.searchParams.has('login_hint')).toBe(false)
    expect(url.searchParams.has('prompt')).toBe(false)
  })

  it('inclui o login_hint ao reconectar', () => {
    const url = new URL(
      buildAuthorizationUrl({
        clientId: 'c',
        redirectUri: 'https://v1skaino.github.io/juntos/',
        state: 's',
        loginHint: 'ana@gmail.com',
      }),
    )

    expect(url.searchParams.get('login_hint')).toBe('ana@gmail.com')
  })
})

describe('parseRedirectHash', () => {
  it('sem resposta do Google no hash devolve none', () => {
    expect(parseRedirectHash('', 'abc', NOW)).toEqual({ kind: 'none' })
    expect(parseRedirectHash('#secao', 'abc', NOW)).toEqual({ kind: 'none' })
  })

  it('resposta de sucesso vira o token salvo', () => {
    const hash = `#state=abc&access_token=tok&token_type=Bearer&expires_in=3599&scope=${encodeURIComponent(DRIVE_FILE_SCOPE)}`

    expect(parseRedirectHash(hash, 'abc', NOW)).toEqual({
      kind: 'token',
      token: { accessToken: 'tok', expiresAt: NOW + 3_599_000, scope: DRIVE_FILE_SCOPE },
    })
  })

  it('state diferente do guardado é rejeitado', () => {
    const hash = `#state=outro&access_token=tok&expires_in=3599&scope=${DRIVE_FILE_SCOPE}`

    const result = parseRedirectHash(hash, 'abc', NOW)
    expect(result.kind).toBe('error')
    expect(result.kind === 'error' && result.code).toBe('unknown')
  })

  it('sem state guardado é rejeitado', () => {
    const hash = `#state=abc&access_token=tok&expires_in=3599&scope=${DRIVE_FILE_SCOPE}`

    expect(parseRedirectHash(hash, null, NOW).kind).toBe('error')
  })

  it('campos faltando são rejeitados', () => {
    expect(parseRedirectHash('#state=abc&access_token=tok&scope=x', 'abc', NOW).kind).toBe('error')
    expect(parseRedirectHash('#state=abc&access_token=tok&expires_in=3599', 'abc', NOW).kind).toBe(
      'error',
    )
    expect(
      parseRedirectHash('#state=abc&access_token=tok&expires_in=abc&scope=x', 'abc', NOW).kind,
    ).toBe('error')
    expect(
      parseRedirectHash('#state=abc&access_token=&expires_in=10&scope=x', 'abc', NOW).kind,
    ).toBe('error')
  })

  it('error=access_denied vira o código access_denied', () => {
    const result = parseRedirectHash('#error=access_denied&state=abc', 'abc', NOW)

    expect(result).toEqual({ kind: 'error', code: 'access_denied', detail: 'access_denied' })
  })

  it('outro erro do Google vira unknown', () => {
    const result = parseRedirectHash('#error=server_error&state=abc', 'abc', NOW)

    expect(result.kind === 'error' && result.code).toBe('unknown')
  })
})

describe('toReturnPath', () => {
  it('guarda o caminho relativo ao base, com a query', () => {
    expect(toReturnPath('/juntos/ajustes', '?aba=1', '/juntos/')).toBe('/ajustes?aba=1')
    expect(toReturnPath('/juntos/', '', '/juntos/')).toBe('/')
    expect(toReturnPath('/juntos', '', '/juntos/')).toBe('/')
  })

  it('caminho fora do app volta para a raiz', () => {
    expect(toReturnPath('/outro/lugar', '?x=1', '/juntos/')).toBe('/')
  })
})

describe('resolveReturnUrl', () => {
  it('monta o endereço dentro do app para caminhos relativos do próprio app', () => {
    expect(resolveReturnUrl('/ajustes?aba=1', '/juntos/')).toBe('/juntos/ajustes?aba=1')
    expect(resolveReturnUrl('/', '/juntos/')).toBe('/juntos/')
  })

  it('ignora qualquer coisa que não seja um caminho relativo do app', () => {
    expect(resolveReturnUrl(null, '/juntos/')).toBeNull()
    expect(resolveReturnUrl('', '/juntos/')).toBeNull()
    expect(resolveReturnUrl('ajustes', '/juntos/')).toBeNull()
    expect(resolveReturnUrl('//evil.com/x', '/juntos/')).toBeNull()
    expect(resolveReturnUrl('/\\evil.com', '/juntos/')).toBeNull()
    expect(resolveReturnUrl('https://evil.com/', '/juntos/')).toBeNull()
    expect(resolveReturnUrl('javascript:alert(1)', '/juntos/')).toBeNull()
  })
})
