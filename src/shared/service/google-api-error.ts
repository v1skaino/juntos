export class GoogleApiError extends Error {
  code: string
  statusCode: number
  details?: unknown

  constructor(message: string, code: string, statusCode: number, details?: unknown) {
    super(message)
    this.name = 'GoogleApiError'
    this.code = code
    this.statusCode = statusCode
    this.details = details
  }
}
