import { describe, expect, it } from 'vitest'
import { parseEnvironment } from '@/shared/config/environment/parse-environment'

const RAW_ENV = {
  VITE_GOOGLE_CLIENT_ID: 'client-id.apps.googleusercontent.com',
  VITE_GOOGLE_API_KEY: 'api-key',
  VITE_GOOGLE_APP_ID: '123456789',
  BASE_URL: '/juntos/',
}

describe('parseEnvironment', () => {
  it('parseEnvironment devolve a configuração quando todas as variáveis existem', () => {
    expect(parseEnvironment(RAW_ENV)).toEqual({
      googleClientId: 'client-id.apps.googleusercontent.com',
      googleApiKey: 'api-key',
      googleAppId: '123456789',
      baseUrl: '/juntos/',
    })
  })

  it('parseEnvironment lança erro citando VITE_GOOGLE_API_KEY quando ela falta', () => {
    const raw = { ...RAW_ENV, VITE_GOOGLE_API_KEY: undefined }

    expect(() => parseEnvironment(raw)).toThrow(/VITE_GOOGLE_API_KEY/)
  })

  it('parseEnvironment lança erro quando VITE_GOOGLE_APP_ID não é só dígitos', () => {
    const raw = { ...RAW_ENV, VITE_GOOGLE_APP_ID: '123abc' }

    expect(() => parseEnvironment(raw)).toThrow(/VITE_GOOGLE_APP_ID/)
  })
})
