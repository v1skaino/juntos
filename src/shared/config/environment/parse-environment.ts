export interface Environment {
  googleClientId: string
  googleApiKey: string
  googleAppId: string
  baseUrl: string
}

const APP_ID_ONLY_DIGITS = /^\d+$/

function readRequired(raw: Record<string, string | undefined>, name: string): string {
  const value = raw[name]

  if (!value) {
    throw new Error(`Variável de ambiente ausente: ${name}`)
  }

  return value
}

export function parseEnvironment(raw: Record<string, string | undefined>): Environment {
  const googleClientId = readRequired(raw, 'VITE_GOOGLE_CLIENT_ID')
  const googleApiKey = readRequired(raw, 'VITE_GOOGLE_API_KEY')
  const googleAppId = readRequired(raw, 'VITE_GOOGLE_APP_ID')
  const baseUrl = readRequired(raw, 'BASE_URL')

  if (!APP_ID_ONLY_DIGITS.test(googleAppId)) {
    throw new Error('Variável de ambiente VITE_GOOGLE_APP_ID deve conter somente dígitos')
  }

  return { googleClientId, googleApiKey, googleAppId, baseUrl }
}
