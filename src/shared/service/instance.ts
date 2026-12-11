import { GoogleApiError } from './google-api-error'

export type TokenSource = {
  getAccessToken(): string | null
  onUnauthorized(): void
}

type GoogleFetchInit = {
  method?: string
  body?: unknown
  query?: Record<string, string>
}

type GoogleErrorBody = {
  error?: {
    message?: string
    status?: string
  }
}

let tokenSource: TokenSource | null = null

export function configureGoogleApi(source: TokenSource): void {
  tokenSource = source
}

export async function googleFetch<T>(
  url: string,
  fallbackMessage: string,
  init?: GoogleFetchInit,
): Promise<T> {
  if (!tokenSource) {
    throw new GoogleApiError(fallbackMessage, 'NO_TOKEN', 0)
  }

  const token = tokenSource.getAccessToken()
  if (!token) {
    throw new GoogleApiError(fallbackMessage, 'NO_TOKEN', 0)
  }

  const requestUrl = buildUrl(url, init?.query)
  const hasBody = init?.body !== undefined

  let response: Response
  try {
    response = await fetch(requestUrl, {
      method: init?.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(hasBody ? { body: JSON.stringify(init?.body) } : {}),
    })
  } catch {
    throw new GoogleApiError(fallbackMessage, 'NETWORK', 0)
  }

  if (response.status === 401) {
    tokenSource.onUnauthorized()
    throw await buildErrorFromResponse(response, fallbackMessage, 'UNAUTHORIZED')
  }

  if (response.status === 204) {
    return undefined as T
  }

  if (!response.ok) {
    throw await buildErrorFromResponse(response, fallbackMessage, 'UNKNOWN')
  }

  try {
    return (await response.json()) as T
  } catch {
    throw new GoogleApiError(fallbackMessage, 'UNKNOWN', response.status)
  }
}

async function buildErrorFromResponse(
  response: Response,
  fallbackMessage: string,
  defaultCode: string,
): Promise<GoogleApiError> {
  let body: unknown
  try {
    body = await response.json()
  } catch {
    return new GoogleApiError(fallbackMessage, defaultCode, response.status)
  }

  const errorBody = body as GoogleErrorBody
  if (errorBody?.error?.message) {
    return new GoogleApiError(
      errorBody.error.message,
      errorBody.error.status ?? defaultCode,
      response.status,
      body,
    )
  }

  return new GoogleApiError(fallbackMessage, defaultCode, response.status, body)
}

function buildUrl(url: string, query?: Record<string, string>): string {
  if (!query || Object.keys(query).length === 0) {
    return url
  }

  const params = new URLSearchParams(query)
  const separator = url.includes('?') ? '&' : '?'
  return `${url}${separator}${params.toString()}`
}
