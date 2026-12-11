import { describe, expect, it } from 'vitest'
import { GoogleApiError } from '@/shared/service/google-api-error'
import { resolveShareErrorMessage } from '@/shared/utils/resolve-share-error-message'

describe('resolveShareErrorMessage', () => {
  it('resolveShareErrorMessage traduz convite recusado pelo Google (400)', () => {
    const error = new GoogleApiError('mensagem crua da API', 'invalidSharingRequest', 400)

    expect(resolveShareErrorMessage(error)).toBe(
      'Não deu para convidar esse e-mail. Confira se ele é de uma conta Google.',
    )
  })

  it('resolveShareErrorMessage traduz falta de permissão (403)', () => {
    const error = new GoogleApiError('mensagem crua da API', 'forbidden', 403)

    expect(resolveShareErrorMessage(error)).toBe(
      'Você não tem permissão para convidar pessoas nessa planilha.',
    )
  })

  it('resolveShareErrorMessage usa a própria mensagem para outro erro do Google', () => {
    const error = new GoogleApiError('O servidor falhou', 'internalError', 500)

    expect(resolveShareErrorMessage(error)).toBe('O servidor falhou')
  })

  it('resolveShareErrorMessage usa a própria mensagem para um erro comum', () => {
    const error = new Error('falha de rede')

    expect(resolveShareErrorMessage(error)).toBe('falha de rede')
  })

  it('resolveShareErrorMessage cai numa mensagem padrão quando o erro não tem mensagem', () => {
    expect(resolveShareErrorMessage('algo estranho')).toBe('Não foi possível enviar o convite')
  })
})
