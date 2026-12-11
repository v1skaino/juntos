export type StoredToken = {
  accessToken: string
  expiresAt: number
  scope: string
}

// Margem de segurança: um token que vence em menos de 60 s é tratado como já
// vencido, para não devolver um token que expira no meio de uma chamada.
const MIN_REMAINING_MS = 60_000

export function resolveStoredToken(raw: string | null, now: number): StoredToken | null {
  if (!raw) {
    return null
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }

  if (!isStoredToken(parsed)) {
    return null
  }

  if (parsed.expiresAt - now < MIN_REMAINING_MS) {
    return null
  }

  return parsed
}

function isStoredToken(value: unknown): value is StoredToken {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const candidate = value as Record<string, unknown>

  return (
    typeof candidate.accessToken === 'string' &&
    typeof candidate.expiresAt === 'number' &&
    typeof candidate.scope === 'string'
  )
}
