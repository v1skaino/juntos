import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SessionContext } from '@/shared/contexts/session/context'
import type { SessionContextValue } from '@/shared/contexts/session/types'
import { SpreadsheetContext } from '@/shared/contexts/spreadsheet/context'
import type { SpreadsheetContextValue } from '@/shared/contexts/spreadsheet/types'
import type { DadosContas } from '@/shared/domain/contas/types'
import {
  esquecerAcessoDoCasal,
  nomeDeQuem,
  primeiroNome,
  usePessoasDoCasal,
} from '@/shared/hooks/use-pessoas-do-casal'
import { driveService } from '@/shared/service/drive/service'
import {
  dadosVazios,
  umaConta,
  umaPessoa,
  umMovimentoDivida,
} from '@/test/shared/domain/contas/dados-de-teste'

vi.mock('@/shared/service/drive/service', () => ({
  driveService: { listPeople: vi.fn() },
}))

function wrapper({ name = 'lucas@x.com', comPlanilha = false } = {}) {
  const sessao = { user: { email: 'lucas@x.com', name } } as unknown as SessionContextValue
  const planilha = {
    active: { id: 'sheet-1', name: 'Junto$', ownedByMe: true, modifiedTime: '' },
  } as unknown as SpreadsheetContextValue
  return function Wrapper({ children }: { children: ReactNode }) {
    const comSessao = <SessionContext.Provider value={sessao}>{children}</SessionContext.Provider>
    return comPlanilha ? (
      <SpreadsheetContext.Provider value={planilha}>{comSessao}</SpreadsheetContext.Provider>
    ) : (
      comSessao
    )
  }
}

describe('primeiroNome', () => {
  it('usa o primeiro nome do nome completo, ou o começo do e-mail', () => {
    expect(primeiroNome('Yasmin Souza', 'y@x.com')).toBe('Yasmin')
    expect(primeiroNome('', 'lucas.viscaino@x.com')).toBe('Lucas')
    expect(primeiroNome('yasmin@x.com', 'yasmin@x.com')).toBe('Yasmin')
  })
})

describe('usePessoasDoCasal', () => {
  beforeEach(() => {
    esquecerAcessoDoCasal()
    vi.mocked(driveService.listPeople).mockReset()
  })

  it('sem a planilha, acha o outro do casal pelos e-mails dos dados (nunca uma pessoa de fora)', () => {
    const dados: DadosContas = dadosVazios({
      pessoas: [umaPessoa({ id: 'mae' })],
      contas: [umaConta({ dono: 'yasmin@x.com' }), umaConta({ id: 'c2', dono: 'junto' })],
      movimentosDivida: [umMovimentoDivida({ pessoaId: 'mae', credor: 'lucas@x.com' })],
    })
    const { result } = renderHook(() => usePessoasDoCasal(dados), { wrapper: wrapper() })
    expect(result.current).toEqual([
      { email: 'lucas@x.com', nome: 'Lucas' },
      { email: 'yasmin@x.com', nome: 'Yasmin' },
    ])
  })

  it('só quem está logado quando não há outro', () => {
    const { result } = renderHook(() => usePessoasDoCasal(dadosVazios()), {
      wrapper: wrapper({ name: 'Lucas Viscaino' }),
    })
    expect(result.current).toEqual([{ email: 'lucas@x.com', nome: 'Lucas' }])
  })

  it('com a lista de acesso da planilha usa os nomes do Google', async () => {
    vi.mocked(driveService.listPeople).mockResolvedValue([
      { email: 'lucas@x.com', name: 'Lucas Viscaino', role: 'owner' },
      { email: 'yas@x.com', name: 'Yasmin Souza', role: 'writer' },
    ])
    const { result } = renderHook(() => usePessoasDoCasal(dadosVazios()), {
      wrapper: wrapper({ comPlanilha: true }),
    })
    await waitFor(() =>
      expect(result.current).toEqual([
        { email: 'lucas@x.com', nome: 'Lucas' },
        { email: 'yas@x.com', nome: 'Yasmin' },
      ]),
    )
    expect(driveService.listPeople).toHaveBeenCalledWith('sheet-1')
  })

  it('com 3+ pessoas no Drive, o outro é quem mais aparece nos dados', async () => {
    vi.mocked(driveService.listPeople).mockResolvedValue([
      { email: 'lucas@x.com', name: 'Lucas Viscaino', role: 'owner' },
      { email: 'contador@x.com', name: 'Carlos Contador', role: 'reader' },
      { email: 'yas@x.com', name: 'Yasmin Souza', role: 'writer' },
    ])
    const dados = dadosVazios({
      contas: [
        umaConta({ dono: 'yas@x.com' }),
        umaConta({ id: 'c2', dono: 'yas@x.com' }),
        umaConta({ id: 'c3', dono: 'contador@x.com' }),
      ],
    })
    const { result } = renderHook(() => usePessoasDoCasal(dados), {
      wrapper: wrapper({ comPlanilha: true }),
    })
    await waitFor(() =>
      expect(result.current).toEqual([
        { email: 'lucas@x.com', nome: 'Lucas' },
        { email: 'yas@x.com', nome: 'Yasmin' },
      ]),
    )
  })

  it('com 3+ pessoas no Drive e nada nos dados, fica o primeiro da lista', async () => {
    vi.mocked(driveService.listPeople).mockResolvedValue([
      { email: 'lucas@x.com', name: 'Lucas', role: 'owner' },
      { email: 'yas@x.com', name: 'Yasmin', role: 'writer' },
      { email: 'contador@x.com', name: 'Carlos', role: 'reader' },
    ])
    const { result } = renderHook(() => usePessoasDoCasal(dadosVazios()), {
      wrapper: wrapper({ comPlanilha: true }),
    })
    await waitFor(() => expect(result.current.map((p) => p.nome)).toEqual(['Lucas', 'Yasmin']))
  })

  it('falha ao ler a lista de acesso fica só com os dados', async () => {
    vi.mocked(driveService.listPeople).mockRejectedValue(new Error('403'))
    const dados = dadosVazios({ contas: [umaConta({ dono: 'yasmin@x.com' })] })
    const { result } = renderHook(() => usePessoasDoCasal(dados), {
      wrapper: wrapper({ comPlanilha: true }),
    })
    await waitFor(() => expect(driveService.listPeople).toHaveBeenCalled())
    expect(result.current.map((p) => p.nome)).toEqual(['Lucas', 'Yasmin'])
  })
})

describe('nomeDeQuem', () => {
  const casal = [
    { email: 'lucas@x.com', nome: 'Lucas' },
    { email: 'yasmin.s@x.com', nome: 'Yasmin' },
  ]
  const dados = dadosVazios({ pessoas: [umaPessoa({ id: 'mae-1', nome: 'Mãe' })] })

  it('junto vira junto$, pessoa de fora pelo nome, o casal pelo primeiro nome', () => {
    expect(nomeDeQuem('junto', casal, dados)).toBe('junto$')
    expect(nomeDeQuem('mae-1', casal, dados)).toBe('Mãe')
    expect(nomeDeQuem('yasmin.s@x.com', casal, dados)).toBe('Yasmin')
  })

  it('e-mail que não está no casal vira o começo do e-mail', () => {
    expect(nomeDeQuem('ana.paula@x.com', casal, null)).toBe('Ana')
  })
})
