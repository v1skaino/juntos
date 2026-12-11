import { GoogleApiError } from '@/shared/service/google-api-error'

const INVALID_EMAIL_MESSAGE =
  'Não deu para convidar esse e-mail. Confira se ele é de uma conta Google.'

const FORBIDDEN_MESSAGE = 'Você não tem permissão para convidar pessoas nessa planilha.'

const FALLBACK_MESSAGE = 'Não foi possível enviar o convite'

// Traduz o erro de `driveService.shareWith` numa mensagem em pt-BR para
// mostrar perto do campo de e-mail. `400` e `403` são os casos mapeados pelo
// Drive para, respectivamente, um e-mail que não é de conta Google e falta
// de permissão para compartilhar; qualquer outro `GoogleApiError` ou `Error`
// usa a própria mensagem.
export function resolveShareErrorMessage(error: unknown): string {
  if (error instanceof GoogleApiError) {
    if (error.statusCode === 400) {
      return INVALID_EMAIL_MESSAGE
    }

    if (error.statusCode === 403) {
      return FORBIDDEN_MESSAGE
    }

    return error.message
  }

  if (error instanceof Error) {
    return error.message
  }

  return FALLBACK_MESSAGE
}
