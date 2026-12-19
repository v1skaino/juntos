import { act, render, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ContasContext, type ContasContextValue } from '@/shared/contexts/contas/context'
import { SessionContext } from '@/shared/contexts/session/context'
import { SessionStatus, type SessionContextValue } from '@/shared/contexts/session/types'
import { TemaProvider } from '@/shared/contexts/tema/tema-provider'
import type { DadosContas, Preferencia, Tema } from '@/shared/domain/contas/types'
import { useTema } from '@/shared/hooks/use-tema'
import { dadosVazios } from '@/test/shared/domain/contas/dados-de-teste'

const LUCAS = 'lucas@x.com'
const YASMIN = 'yasmin@x.com'

function preferencia(email: string, tema: Tema): Preferencia {
  return { id: `pref-${email}`, criadoEm: '2026-12-01', criadoPor: email, email, tema }
}

function sessao(email: string): SessionContextValue {
  return {
    status: SessionStatus.SignedIn,
    user: { email, name: email },
    signIn: vi.fn(),
    reconnect: vi.fn(),
    signOut: vi.fn(),
    getAccessToken: () => 'tok',
    redirectError: null,
  }
}

function contas(
  dados: DadosContas | null,
  salvarTema: (tema: Tema) => Promise<void> = vi.fn().mockResolvedValue(undefined),
): ContasContextValue {
  return {
    status: dados ? 'ready' : 'loading',
    dados,
    error: null,
    recarregar: vi.fn(),
    desfazer: vi.fn(),
    acoes: { salvarTema } as unknown as ContasContextValue['acoes'],
  }
}

function envolver(valor: ContasContextValue, email = LUCAS) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <SessionContext.Provider value={sessao(email)}>
        <ContasContext.Provider value={valor}>
          <TemaProvider>{children}</TemaProvider>
        </ContasContext.Provider>
      </SessionContext.Provider>
    )
  }
}

afterEach(() => {
  delete document.documentElement.dataset.tema
})

describe('TemaProvider', () => {
  it('o tema da pessoa logada vai para data-tema', () => {
    const Wrapper = envolver(contas(dadosVazios({ preferencias: [preferencia(LUCAS, 'ameixa')] })))
    render(<Wrapper>conteúdo</Wrapper>)

    expect(document.documentElement.dataset.tema).toBe('ameixa')
  })

  it('sem preferência vale coral', () => {
    const Wrapper = envolver(contas(dadosVazios()))
    render(<Wrapper>conteúdo</Wrapper>)

    expect(document.documentElement.dataset.tema).toBe('coral')
  })

  it('antes de os dados carregarem vale coral', () => {
    const Wrapper = envolver(contas(null))
    render(<Wrapper>conteúdo</Wrapper>)

    expect(document.documentElement.dataset.tema).toBe('coral')
  })

  it('o tema da Yasmin não muda o do Lucas', () => {
    const Wrapper = envolver(
      contas(dadosVazios({ preferencias: [preferencia(YASMIN, 'petroleo')] })),
      LUCAS,
    )
    render(<Wrapper>conteúdo</Wrapper>)

    expect(document.documentElement.dataset.tema).toBe('coral')
  })

  it('fora das rotas de contas volta ao coral', () => {
    const Wrapper = envolver(contas(dadosVazios({ preferencias: [preferencia(LUCAS, 'indigo')] })))
    const { unmount } = render(<Wrapper>conteúdo</Wrapper>)

    expect(document.documentElement.dataset.tema).toBe('indigo')
    unmount()
    // sem `data-tema` valem os tokens padrão do `@theme` (Coral)
    expect(document.documentElement.dataset.tema).toBeUndefined()
  })
})

describe('useTema', () => {
  it('escolher aplica na hora e salva', async () => {
    let concluir: () => void = () => undefined
    const salvarTema = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          concluir = resolve
        }),
    )
    const { result } = renderHook(() => useTema(), {
      wrapper: envolver(contas(dadosVazios(), salvarTema)),
    })

    let salvando: Promise<void> = Promise.resolve()
    act(() => {
      salvando = result.current.escolher('floresta')
    })

    // ainda salvando: a cor já mudou
    expect(result.current.tema).toBe('floresta')
    expect(document.documentElement.dataset.tema).toBe('floresta')
    expect(salvarTema).toHaveBeenCalledWith('floresta')

    await act(async () => {
      concluir()
      await salvando
    })
    expect(result.current.tema).toBe('floresta')
  })

  it('falha ao salvar volta ao tema anterior e repassa o erro', async () => {
    const salvarTema = vi.fn().mockRejectedValue(new Error('Sem conexão.'))
    const { result } = renderHook(() => useTema(), {
      wrapper: envolver(
        contas(dadosVazios({ preferencias: [preferencia(LUCAS, 'grafite')] }), salvarTema),
      ),
    })

    await act(async () => {
      await expect(result.current.escolher('agua')).rejects.toThrow('Sem conexão.')
    })

    expect(result.current.tema).toBe('grafite')
    expect(document.documentElement.dataset.tema).toBe('grafite')
  })
})
