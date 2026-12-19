import { beforeEach, describe, expect, it, vi } from 'vitest'
import { authService } from '@/shared/service/auth/service'
import { googleFetch } from '@/shared/service/instance'

vi.mock('@/shared/service/instance', () => ({
  googleFetch: vi.fn(),
}))

describe('authService.getUserInfo', () => {
  beforeEach(() => {
    vi.mocked(googleFetch).mockReset()
  })

  it('busca os dados do usuário no Drive (sem o userinfo do OpenID)', async () => {
    vi.mocked(googleFetch).mockResolvedValue({
      user: { displayName: 'Ana', emailAddress: 'ana@gmail.com', photoLink: 'https://foto' },
    })

    await expect(authService.getUserInfo()).resolves.toEqual({
      email: 'ana@gmail.com',
      name: 'Ana',
      picture: 'https://foto',
    })

    const [url, , init] = vi.mocked(googleFetch).mock.calls[0] ?? []
    expect(url).toBe('https://www.googleapis.com/drive/v3/about')
    expect(init).toEqual({ query: { fields: 'user(displayName,emailAddress,photoLink)' } })
  })

  it('sem nome usa o e-mail e sem foto deixa picture de fora', async () => {
    vi.mocked(googleFetch).mockResolvedValue({ user: { emailAddress: 'ana@gmail.com' } })

    await expect(authService.getUserInfo()).resolves.toEqual({
      email: 'ana@gmail.com',
      name: 'ana@gmail.com',
    })
  })

  it('sem e-mail na resposta falha', async () => {
    vi.mocked(googleFetch).mockResolvedValue({ user: {} })

    await expect(authService.getUserInfo()).rejects.toThrow()
  })
})
