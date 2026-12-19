import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppFile } from '@/shared/config/google/app-file'
import { ContasProvider } from '@/shared/contexts/contas/contas-provider'
import { SessionContext } from '@/shared/contexts/session/context'
import { SessionStatus } from '@/shared/contexts/session/types'
import type { SessionContextValue } from '@/shared/contexts/session/types'
import { SpreadsheetContext } from '@/shared/contexts/spreadsheet/context'
import type { SpreadsheetContextValue } from '@/shared/contexts/spreadsheet/types'
import type { PlanoDeEscrita } from '@/shared/domain/contas/editar-regra'
import { parcelasDaConta } from '@/shared/domain/contas/ocorrencias'
import type { DadosContas } from '@/shared/domain/contas/types'
import { useContas } from '@/shared/hooks/use-contas'
import { contasService } from '@/shared/service/contas/service'
import {
  dadosVazios,
  umaCategoria,
  umaConta,
  umaEntrada,
  umCartao,
  umMovimentoDivida,
  umPagamento,
  umPagamentoDeFatura,
  umaPessoa,
} from '@/test/shared/domain/contas/dados-de-teste'

vi.mock('@/shared/service/contas/service', () => ({
  contasService: {
    lerTudo: vi.fn(),
    gravarPlanoAtomico: vi.fn(),
    salvarConfig: vi.fn(),
  },
}))

vi.mock('@/shared/utils/hoje-local', () => ({
  hojeLocal: () => '2026-12-20',
}))

const EMAIL = 'yasmin@x.com'
const PLANILHA: AppFile = { id: 'planilha-1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }

const SESSAO: SessionContextValue = {
  status: SessionStatus.SignedIn,
  user: { email: EMAIL, name: 'Yasmin' },
  signIn: vi.fn(),
  reconnect: vi.fn(),
  signOut: vi.fn(),
  getAccessToken: () => 'tok',
  redirectError: null,
}

const PLANILHA_ATIVA: SpreadsheetContextValue = {
  status: 'ready',
  active: PLANILHA,
  candidates: [PLANILHA],
  error: null,
  select: vi.fn(),
  create: vi.fn(),
  refresh: vi.fn(),
}

// Compra no cartão em 01/12 (antes do fechamento, dia 3): fatura 2026-12,
// vencida em 10/12, total R$ 100,00. Mais uma conta fora do cartão.
const compra = umaConta({
  id: 'compra',
  valorTotal: 10000,
  data: '2026-12-01',
  cartaoId: 'cartao-1',
})
const luz = umaConta({ id: 'luz', descricao: 'Luz', valorTotal: 24100, data: '2026-12-15' })

function dadosIniciais(mudancas: Partial<DadosContas> = {}): DadosContas {
  return dadosVazios({ cartoes: [umCartao()], contas: [compra, luz], ...mudancas })
}

function renderContas() {
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <SessionContext.Provider value={SESSAO}>
        <SpreadsheetContext.Provider value={PLANILHA_ATIVA}>
          <ContasProvider>{children}</ContasProvider>
        </SpreadsheetContext.Provider>
      </SessionContext.Provider>
    )
  }
  return renderHook(() => useContas(), { wrapper })
}

const gravar = () => vi.mocked(contasService.gravarPlanoAtomico)

function planosGravados(): PlanoDeEscrita[] {
  return gravar().mock.calls.map(([, plano]) => plano)
}

function inseridos(aba: keyof DadosContas): unknown[] {
  return planosGravados().flatMap((p) => (p.inserir[aba] as unknown[] | undefined) ?? [])
}

function atualizacoes(): PlanoDeEscrita['atualizar'] {
  return planosGravados().flatMap((p) => p.atualizar)
}

async function renderPronto(dados: DadosContas = dadosIniciais()) {
  vi.mocked(contasService.lerTudo).mockResolvedValue(dados)
  const hook = renderContas()
  await waitFor(() => expect(hook.result.current.status).toBe('ready'))
  return hook
}

describe('ContasProvider', () => {
  beforeEach(() => {
    gravar().mockReset().mockResolvedValue(undefined)
    vi.mocked(contasService.salvarConfig).mockReset().mockResolvedValue(undefined)
    vi.mocked(contasService.lerTudo).mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('carrega os dados ao montar', async () => {
    const dados = dadosIniciais()
    const { result } = await renderPronto(dados)

    expect(contasService.lerTudo).toHaveBeenCalledWith('planilha-1')
    expect(result.current.dados).toEqual(dados)
    expect(result.current.error).toBeNull()
  })

  it('erro ao carregar deixa status error com a mensagem', async () => {
    vi.mocked(contasService.lerTudo).mockRejectedValue(new Error('sem rede'))
    const { result } = renderContas()

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('sem rede')
    expect(result.current.dados).toBeNull()
  })

  it('pagarFatura abaixo do total rejeita sem gravar', async () => {
    const { result } = await renderPronto()

    await act(async () => {
      await expect(
        result.current.acoes.pagarFatura('cartao-1', '2026-12', 9999, '2026-12-20'),
      ).rejects.toThrow('O valor pago não pode ser menor que o total da fatura')
    })

    expect(gravar()).not.toHaveBeenCalled()
    expect(result.current.dados?.pagamentos).toEqual([])
  })

  it('pagarFatura no total grava o pagamento da fatura', async () => {
    const { result } = await renderPronto()

    await act(() => result.current.acoes.pagarFatura('cartao-1', '2026-12', 10000, '2026-12-20'))

    expect(inseridos('pagamentos')).toEqual([
      expect.objectContaining({
        alvo: { tipo: 'fatura', cartaoId: 'cartao-1', mes: '2026-12' },
        valor: 10000,
        data: '2026-12-20',
      }),
    ])
    expect(result.current.dados?.pagamentos).toHaveLength(1)
  })

  it('pagarComCartao grava conta e pagamento e atualiza dados', async () => {
    const { result } = await renderPronto()
    const parcela = parcelasDaConta(luz, dadosIniciais(), '2026-12')[0]

    await act(() =>
      result.current.acoes.pagarComCartao(parcela, {
        cartaoId: 'cartao-1',
        vezes: 2,
        totalNoCartao: 26000,
        data: '2026-12-20',
      }),
    )

    expect(inseridos('contas')).toEqual([
      expect.objectContaining({ cartaoId: 'cartao-1', valorTotal: 26000, parcelas: 2 }),
    ])
    expect(inseridos('pagamentos')).toEqual([
      expect.objectContaining({
        alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 },
        valor: 0,
        jurosMarcados: 1900,
      }),
    ])

    const dados = result.current.dados as DadosContas
    expect(dados.contas).toHaveLength(3)
    const novaConta = dados.contas[2]
    expect(dados.pagamentos).toEqual([
      expect.objectContaining({ viaCartaoContaId: novaConta.id, jurosMarcados: 1900 }),
    ])
  })

  it('falha ao gravar desfaz a mudança otimista e repassa o erro', async () => {
    const dados = dadosIniciais()
    const { result } = await renderPronto(dados)
    let liberar: (erro: Error) => void = () => undefined
    gravar().mockReturnValueOnce(
      new Promise((_, reject) => {
        liberar = reject
      }),
    )
    const parcela = parcelasDaConta(luz, dados, '2026-12')[0]

    let promessa: Promise<void> = Promise.resolve()
    act(() => {
      promessa = result.current.acoes.pagarParcela(parcela, 24100, '2026-12-15')
    })
    // otimista: já aparece antes de a planilha responder
    await waitFor(() => expect(result.current.dados?.pagamentos).toHaveLength(1))

    await act(async () => {
      liberar(new Error('Não foi possível adicionar dados na aba "Pagamentos"'))
      await expect(promessa).rejects.toThrow('Não foi possível adicionar dados')
    })

    expect(result.current.dados).toEqual(dados)
  })

  it('apagar e desfazer em até 10 s restaura', async () => {
    const dados = dadosIniciais()
    const { result } = await renderPronto(dados)
    vi.useFakeTimers()

    await act(() => result.current.acoes.apagarConta('luz'))
    expect(gravar()).toHaveBeenCalledWith('planilha-1', {
      inserir: {},
      atualizar: [{ aba: 'contas', id: 'luz', campos: { apagadoEm: '2026-12-20' } }],
    })
    expect(result.current.dados?.contas.find((c) => c.id === 'luz')?.apagadoEm).toBe('2026-12-20')

    await act(() => vi.advanceTimersByTimeAsync(9000))
    await act(() => result.current.desfazer())

    expect(planosGravados().at(-1)?.atualizar).toEqual([
      { aba: 'contas', id: 'luz', campos: { apagadoEm: undefined } },
    ])
    expect('apagadoEm' in (planosGravados().at(-1)?.atualizar[0].campos ?? {})).toBe(true)
    expect(result.current.dados).toEqual(dados)
  })

  it('depois de 10 s desfazer não faz nada', async () => {
    const { result } = await renderPronto()
    vi.useFakeTimers()

    await act(() => result.current.acoes.apagarConta('luz'))
    await act(() => vi.advanceTimersByTimeAsync(10001))
    await act(() => result.current.desfazer())

    expect(gravar()).toHaveBeenCalledTimes(1)
    expect(result.current.dados?.contas.find((c) => c.id === 'luz')?.apagadoEm).toBe('2026-12-20')
  })

  it('desfazer apagar "só esta" apaga a exceção criada', async () => {
    const { result } = await renderPronto()
    vi.useFakeTimers()

    await act(() => result.current.acoes.apagarConta('luz', 'este', 1))
    const excecao = result.current.dados?.excecoes[0]
    expect(excecao).toEqual(expect.objectContaining({ contaId: 'luz', indice: 1, removida: true }))

    await act(() => result.current.desfazer())

    expect(planosGravados().at(-1)?.atualizar).toEqual([
      { aba: 'excecoes', id: excecao?.id, campos: { apagadoEm: '2026-12-20' } },
    ])
    expect(result.current.dados?.excecoes[0].apagadoEm).toBe('2026-12-20')
  })

  it('quem fica registrado como criadoPor/quem é o e-mail da sessão', async () => {
    const dados = dadosIniciais()
    const { result } = await renderPronto(dados)
    const parcela = parcelasDaConta(luz, dados, '2026-12')[0]

    await act(() => result.current.acoes.pagarParcela(parcela, 24100, '2026-12-15'))
    await act(async () => {
      await result.current.acoes.salvarPessoa({ nome: 'Mãe' })
    })

    const atual = result.current.dados as DadosContas
    expect(atual.pagamentos[0]).toEqual(
      expect.objectContaining({ criadoPor: EMAIL, quem: EMAIL, criadoEm: '2026-12-20' }),
    )
    expect(atual.pessoas[0]).toEqual(
      expect.objectContaining({ nome: 'Mãe', criadoPor: EMAIL, criadoEm: '2026-12-20' }),
    )
    expect(typeof atual.pessoas[0].id).toBe('string')
  })

  it('salvar item existente grava só os campos que mudaram (ausente limpa)', async () => {
    const { result } = await renderPronto(
      dadosIniciais({ cartoes: [umCartao({ final4: '1234' })] }),
    )

    await act(async () => {
      await result.current.acoes.salvarCartao({ ...umCartao(), apelido: 'Roxo' })
    })

    expect(atualizacoes()).toEqual([
      { aba: 'cartoes', id: 'cartao-1', campos: { apelido: 'Roxo', final4: undefined } },
    ])
    expect(result.current.dados?.cartoes[0]).toEqual({ ...umCartao(), apelido: 'Roxo' })
  })

  it('salvarConta de uma conta existente edita a regra no escopo pedido', async () => {
    const { result } = await renderPronto()

    await act(() => result.current.acoes.salvarConta({ ...luz, valorTotal: 30000 }, 'este', 1))

    expect(inseridos('excecoes')).toEqual([
      expect.objectContaining({ contaId: 'luz', indice: 1, valor: 30000 }),
    ])
    expect(result.current.dados?.excecoes).toHaveLength(1)
  })

  it('salvarConta mudando o valor de compra com fatura paga é recusado', async () => {
    const { result } = await renderPronto(
      dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] }),
    )

    await act(async () => {
      await expect(
        result.current.acoes.salvarConta({ ...compra, valorTotal: 5000 }),
      ).rejects.toThrow('Essa compra já está numa fatura paga.')
    })
    expect(gravar()).not.toHaveBeenCalled()
  })

  it('apagar compra com fatura paga é recusado sem gravar', async () => {
    const { result } = await renderPronto(
      dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] }),
    )

    await act(async () => {
      await expect(result.current.acoes.apagarConta('compra')).rejects.toThrow(
        'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.',
      )
    })
    expect(gravar()).not.toHaveBeenCalled()
  })

  it('duas ações seguidas gravam uma depois da outra', async () => {
    const dados = dadosIniciais()
    const { result } = await renderPronto(dados)
    let liberar: () => void = () => undefined
    gravar().mockReturnValueOnce(
      new Promise<void>((resolve) => {
        liberar = resolve
      }),
    )

    let primeira: Promise<unknown> = Promise.resolve()
    let segunda: Promise<unknown> = Promise.resolve()
    act(() => {
      primeira = result.current.acoes.salvarPessoa({ nome: 'Mãe' })
      segunda = result.current.acoes.salvarPessoa({ nome: 'Pai' })
    })
    await waitFor(() => expect(gravar()).toHaveBeenCalledTimes(1))
    await act(() => Promise.resolve())
    expect(gravar()).toHaveBeenCalledTimes(1)

    await act(async () => {
      liberar()
      await primeira
      await segunda
    })
    expect(gravar()).toHaveBeenCalledTimes(2)
    expect(result.current.dados?.pessoas.map((p) => p.nome)).toEqual(['Mãe', 'Pai'])
  })

  it('salvarTema cria a preferência do e-mail da sessão', async () => {
    const { result } = await renderPronto()

    await act(() => result.current.acoes.salvarTema('floresta'))

    expect(inseridos('preferencias')).toEqual([
      expect.objectContaining({ email: EMAIL, tema: 'floresta' }),
    ])
  })

  it('salvarConfig grava a configuração', async () => {
    const { result } = await renderPronto()

    await act(() =>
      result.current.acoes.salvarConfig({ saldoInicial: 5000, dataInicio: '2026-12-01' }),
    )

    expect(contasService.salvarConfig).toHaveBeenCalledWith('planilha-1', {
      saldoInicial: 5000,
      dataInicio: '2026-12-01',
    })
    expect(result.current.dados?.config.saldoInicial).toBe(5000)
  })

  describe('fix round 1', () => {
    const ERRO = new Error('Não foi possível adicionar dados na aba "Pagamentos"')
    const parcial = umaConta({ id: 'parcial', cartaoId: 'cartao-1', data: '2026-12-20' })

    function pagarLuzComCartao(result: { current: ReturnType<typeof useContas> }) {
      const parcela = parcelasDaConta(luz, dadosIniciais(), '2026-12')[0]
      return result.current.acoes.pagarComCartao(parcela, {
        cartaoId: 'cartao-1',
        vezes: 1,
        totalNoCartao: 24100,
        data: '2026-12-20',
      })
    }

    it('pagarComCartao com a gravação falhando recarrega da planilha', async () => {
      const { result } = await renderPronto()
      // o que a planilha tiver de verdade (ex.: outra pessoa gravou algo)
      const naPlanilha = dadosIniciais({ contas: [compra, luz, parcial] })
      gravar().mockRejectedValueOnce(ERRO)
      vi.mocked(contasService.lerTudo).mockResolvedValueOnce(naPlanilha)

      await act(async () => {
        await expect(pagarLuzComCartao(result)).rejects.toBe(ERRO)
      })

      expect(contasService.lerTudo).toHaveBeenCalledTimes(2)
      expect(result.current.dados).toEqual(naPlanilha)
    })

    it('se a releitura também falha, volta aos dados de antes', async () => {
      const dados = dadosIniciais()
      const { result } = await renderPronto(dados)
      gravar().mockRejectedValueOnce(ERRO)
      vi.mocked(contasService.lerTudo).mockRejectedValueOnce(new Error('sem rede'))

      await act(async () => {
        await expect(pagarLuzComCartao(result)).rejects.toBe(ERRO)
      })

      expect(result.current.dados).toEqual(dados)
    })

    it('falha de N com N+1 na fila: N+1 roda sobre os dados certos', async () => {
      const { result } = await renderPronto()
      const naPlanilha = dadosIniciais({ contas: [compra, luz, parcial] })
      let falhar: (erro: Error) => void = () => undefined
      gravar().mockReturnValueOnce(
        new Promise((_, reject) => {
          falhar = reject
        }),
      )
      vi.mocked(contasService.lerTudo).mockResolvedValueOnce(naPlanilha)

      let n: Promise<void> = Promise.resolve()
      let n1: Promise<unknown> = Promise.resolve()
      act(() => {
        n = pagarLuzComCartao(result)
        n1 = result.current.acoes.salvarPessoa({ nome: 'Mãe' })
      })
      await waitFor(() => expect(gravar()).toHaveBeenCalledTimes(1))

      await act(async () => {
        falhar(ERRO)
        await expect(n).rejects.toBe(ERRO)
        await n1
      })

      const dados = result.current.dados as DadosContas
      expect(dados.contas.map((c) => c.id)).toEqual(['compra', 'luz', 'parcial'])
      expect(dados.pagamentos).toEqual([])
      expect(dados.pessoas.map((p) => p.nome)).toEqual(['Mãe'])
    })

    it('desfazer depois de outra ação não faz nada', async () => {
      const pago = umPagamento({
        id: 'pag-1',
        alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 },
      })
      const { result } = await renderPronto(dadosIniciais({ pagamentos: [pago] }))
      const parcela = parcelasDaConta(luz, dadosIniciais(), '2026-12')[0]

      await act(() => result.current.acoes.desmarcarPagamento('pag-1'))
      await act(() => result.current.acoes.pagarParcela(parcela, 24100, '2026-12-20'))
      await act(() => result.current.desfazer())

      expect(gravar()).toHaveBeenCalledTimes(2)
      const ativos = result.current.dados?.pagamentos.filter((p) => !p.apagadoEm)
      expect(ativos).toHaveLength(1)
    })

    it('trocar de planilha limpa os dados, recarrega e recusa ação pendente da antiga', async () => {
      let planilhaAtual: SpreadsheetContextValue = PLANILHA_ATIVA
      function wrapper({ children }: { children: ReactNode }) {
        return (
          <SessionContext.Provider value={SESSAO}>
            <SpreadsheetContext.Provider value={planilhaAtual}>
              <ContasProvider>{children}</ContasProvider>
            </SpreadsheetContext.Provider>
          </SessionContext.Provider>
        )
      }
      vi.mocked(contasService.lerTudo).mockResolvedValueOnce(dadosIniciais())
      const { result, rerender } = renderHook(() => useContas(), { wrapper })
      await waitFor(() => expect(result.current.status).toBe('ready'))

      let liberar: () => void = () => undefined
      gravar().mockReturnValueOnce(
        new Promise<void>((resolve) => {
          liberar = resolve
        }),
      )
      let n: Promise<unknown> = Promise.resolve()
      let n1: Promise<unknown> = Promise.resolve()
      act(() => {
        n = result.current.acoes.salvarPessoa({ nome: 'Mãe' })
        n1 = result.current.acoes.salvarPessoa({ nome: 'Pai' })
      })
      await waitFor(() => expect(gravar()).toHaveBeenCalledTimes(1))

      const outra: AppFile = { ...PLANILHA, id: 'planilha-2' }
      planilhaAtual = { ...PLANILHA_ATIVA, active: outra, candidates: [outra] }
      const dadosDaOutra = dadosVazios({ pessoas: [umaPessoa({ id: 'p2', nome: 'Vó' })] })
      vi.mocked(contasService.lerTudo).mockResolvedValueOnce(dadosDaOutra)
      rerender()

      await waitFor(() => expect(result.current.status).toBe('loading'))
      expect(result.current.dados).toBeNull()

      await act(async () => {
        liberar()
        await n
        await expect(n1).rejects.toThrow('A planilha mudou. Tente de novo.')
      })
      expect(gravar()).toHaveBeenCalledTimes(1)

      await waitFor(() => expect(result.current.status).toBe('ready'))
      expect(contasService.lerTudo).toHaveBeenLastCalledWith('planilha-2')
      expect(result.current.dados).toEqual(dadosDaOutra)
    })

    it('nova compra numa fatura paga é recusada', async () => {
      const { result } = await renderPronto(
        dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] }),
      )
      // 20/11 é depois do fechamento de novembro (dia 3): cai na fatura 2026-12, paga.
      const nova = { ...umaConta({ cartaoId: 'cartao-1', data: '2026-11-20' }), id: undefined }

      await act(async () => {
        await expect(result.current.acoes.salvarConta(nova)).rejects.toThrow(
          'Essa compra já está numa fatura paga.',
        )
      })
      expect(gravar()).not.toHaveBeenCalled()
    })

    it('devolução com valor zero ou negativo é recusada', async () => {
      const { result } = await renderPronto(
        dadosIniciais({ pessoas: [umaPessoa()], movimentosDivida: [umMovimentoDivida()] }),
      )

      await act(async () => {
        await expect(result.current.acoes.devolucao('pessoa-1', 0, '2026-12-20')).rejects.toThrow(
          'O valor precisa ser maior que zero.',
        )
      })
      expect(gravar()).not.toHaveBeenCalled()
    })

    it('devolução ambígua pede a escolha da dívida', async () => {
      const { result } = await renderPronto(
        dadosIniciais({
          pessoas: [umaPessoa()],
          movimentosDivida: [
            umMovimentoDivida({ id: 'm1', credor: 'lucas@x.com' }),
            umMovimentoDivida({ id: 'm2', credor: EMAIL }),
          ],
        }),
      )

      await act(async () => {
        await expect(
          result.current.acoes.devolucao('pessoa-1', 1000, '2026-12-20'),
        ).rejects.toThrow('Escolha a qual dívida essa devolução se refere.')
      })
    })
  })

  describe('fix round 2', () => {
    it('editar esta e as próximas com falha não deixa nada gravado', async () => {
      const parcelada = umaConta({
        id: 'sofa',
        tipo: 'parcelada',
        valorTotal: 30000,
        parcelas: 3,
        data: '2026-12-15',
      })
      const pago = umPagamento({
        id: 'pag-3',
        alvo: { tipo: 'parcela', contaId: 'sofa', indice: 3 },
      })
      const dados = dadosIniciais({ contas: [compra, luz, parcelada], pagamentos: [pago] })
      const { result } = await renderPronto(dados)
      const ERRO = new Error('Não foi possível salvar as mudanças na planilha')
      gravar().mockRejectedValueOnce(ERRO)
      vi.mocked(contasService.lerTudo).mockResolvedValueOnce(dados)

      await act(async () => {
        await expect(
          result.current.acoes.salvarConta({ ...parcelada, descricao: 'Sofá novo' }, 'proximos', 2),
        ).rejects.toBe(ERRO)
      })

      // uma única gravação com o plano inteiro (nova regra + fim da antiga +
      // pagamento reapontado): o Sheets aplica tudo ou nada
      expect(gravar()).toHaveBeenCalledTimes(1)
      const plano = planosGravados()[0]
      expect(plano.inserir.contas).toHaveLength(1)
      expect(plano.atualizar).toEqual(
        expect.arrayContaining([
          { aba: 'contas', id: 'sofa', campos: { ateMes: '2026-12' } },
          expect.objectContaining({ aba: 'pagamentos', id: 'pag-3' }),
        ]),
      )
      expect(contasService.lerTudo).toHaveBeenCalledTimes(2)
      expect(result.current.dados).toEqual(dados)
    })

    it('pagar com cartão numa data de fatura já paga é recusado', async () => {
      const { result } = await renderPronto(
        dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] }),
      )
      const parcela = parcelasDaConta(luz, dadosIniciais(), '2026-12')[0]

      await act(async () => {
        await expect(
          // 20/11 cai na fatura 2026-12, já paga
          result.current.acoes.pagarComCartao(parcela, {
            cartaoId: 'cartao-1',
            vezes: 1,
            totalNoCartao: 24100,
            data: '2026-11-20',
          }),
        ).rejects.toThrow('Essa compra já está numa fatura paga.')
      })
      expect(gravar()).not.toHaveBeenCalled()
    })

    it('ação sem mudança não grava nem esquece o desfazer pendente', async () => {
      const dados = dadosIniciais({ cartoes: [umCartao()] })
      const { result } = await renderPronto(dados)

      await act(() => result.current.acoes.apagarConta('luz'))
      await act(async () => {
        await result.current.acoes.salvarCartao(umCartao())
      })
      expect(gravar()).toHaveBeenCalledTimes(1)

      await act(() => result.current.desfazer())
      expect(gravar()).toHaveBeenCalledTimes(2)
      expect(result.current.dados).toEqual(dados)
    })

    it('falha ao carregar a planilha nova: ação na fila diz que os dados não carregaram', async () => {
      let planilhaAtual: SpreadsheetContextValue = PLANILHA_ATIVA
      function wrapper({ children }: { children: ReactNode }) {
        return (
          <SessionContext.Provider value={SESSAO}>
            <SpreadsheetContext.Provider value={planilhaAtual}>
              <ContasProvider>{children}</ContasProvider>
            </SpreadsheetContext.Provider>
          </SessionContext.Provider>
        )
      }
      vi.mocked(contasService.lerTudo).mockResolvedValueOnce(dadosIniciais())
      const { result, rerender } = renderHook(() => useContas(), { wrapper })
      await waitFor(() => expect(result.current.status).toBe('ready'))

      const outra: AppFile = { ...PLANILHA, id: 'planilha-2' }
      planilhaAtual = { ...PLANILHA_ATIVA, active: outra, candidates: [outra] }
      vi.mocked(contasService.lerTudo).mockRejectedValueOnce(new Error('sem rede'))
      rerender()
      await waitFor(() => expect(result.current.status).toBe('error'))

      await act(async () => {
        await expect(result.current.acoes.salvarPessoa({ nome: 'Mãe' })).rejects.toThrow(
          'Os dados das contas ainda não carregaram.',
        )
      })
      expect(gravar()).not.toHaveBeenCalled()
    })
  })
  describe('revisão final', () => {
    it('salvarCartao mudando o fechamento com fatura paga é recusado', async () => {
      const { result } = await renderPronto(
        dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] }),
      )

      await act(async () => {
        // fechamento no dia 1: a compra de 01/12 sai da fatura de dezembro (paga)
        await expect(
          result.current.acoes.salvarCartao({ ...umCartao(), diaFechamento: 1 }),
        ).rejects.toThrow('Essa compra já está numa fatura paga.')
      })
      expect(gravar()).not.toHaveBeenCalled()
    })

    it('salvarCartao: apagar cartão com compras é recusado (arquivar pode)', async () => {
      const { result } = await renderPronto()

      await act(async () => {
        await expect(
          result.current.acoes.salvarCartao({ ...umCartao(), apagadoEm: '2026-12-20' }),
        ).rejects.toThrow('Esse cartão tem compras. Arquive em vez de apagar.')
      })
      expect(gravar()).not.toHaveBeenCalled()

      await act(async () => {
        await result.current.acoes.salvarCartao({ ...umCartao(), arquivadoEm: '2026-12-20' })
      })
      expect(atualizacoes()).toEqual([
        { aba: 'cartoes', id: 'cartao-1', campos: { arquivadoEm: '2026-12-20' } },
      ])
    })

    it('salvarCartao: cartão sem compras pode ser apagado', async () => {
      const { result } = await renderPronto(dadosIniciais({ contas: [luz] }))

      await act(async () => {
        await result.current.acoes.salvarCartao({ ...umCartao(), apagadoEm: '2026-12-20' })
      })
      expect(atualizacoes()).toEqual([
        { aba: 'cartoes', id: 'cartao-1', campos: { apagadoEm: '2026-12-20' } },
      ])
    })

    it('salvarCartao com dia 32 é recusado', async () => {
      const { result } = await renderPronto()

      await act(async () => {
        await expect(
          result.current.acoes.salvarCartao({ ...umCartao(), diaVencimento: 32 }),
        ).rejects.toThrow('O dia precisa estar entre 1 e 31.')
      })
      expect(gravar()).not.toHaveBeenCalled()
    })

    it('ajustarFatura numa fatura paga é recusado', async () => {
      const { result } = await renderPronto(
        dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] }),
      )

      await act(async () => {
        await expect(
          result.current.acoes.ajustarFatura('cartao-1', '2026-12', 20000, 'outros'),
        ).rejects.toThrow('Essa fatura já está paga. Desmarque o pagamento da fatura primeiro.')
      })
      expect(gravar()).not.toHaveBeenCalled()
    })

    it('pagarComCartao numa parcela já paga é recusado', async () => {
      const { result } = await renderPronto(
        dadosIniciais({
          pagamentos: [umPagamento({ alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 } })],
        }),
      )
      const parcela = parcelasDaConta(luz, dadosIniciais(), '2026-12')[0]

      await act(async () => {
        await expect(
          result.current.acoes.pagarComCartao(parcela, {
            cartaoId: 'cartao-1',
            vezes: 1,
            totalNoCartao: 24100,
            data: '2026-12-20',
          }),
        ).rejects.toThrow('Essa conta já está paga.')
      })
      expect(gravar()).not.toHaveBeenCalled()
    })

    it('pagarComCartao numa parcela que já está no cartão é recusado', async () => {
      const { result } = await renderPronto()
      const parcela = parcelasDaConta(compra, dadosIniciais(), '2026-12')[0]

      await act(async () => {
        await expect(
          result.current.acoes.pagarComCartao(parcela, {
            cartaoId: 'cartao-1',
            vezes: 1,
            totalNoCartao: 10000,
            data: '2026-12-20',
          }),
        ).rejects.toThrow('Essa conta já está no cartão.')
      })
      expect(gravar()).not.toHaveBeenCalled()
    })

    it('pagarParcela numa parcela já paga é recusado', async () => {
      const { result } = await renderPronto(
        dadosIniciais({
          pagamentos: [umPagamento({ alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 } })],
        }),
      )
      const parcela = parcelasDaConta(luz, dadosIniciais(), '2026-12')[0]

      await act(async () => {
        await expect(
          result.current.acoes.pagarParcela(parcela, 24100, '2026-12-20'),
        ).rejects.toThrow('Essa conta já está paga.')
      })
      expect(gravar()).not.toHaveBeenCalled()
    })

    it('apagarConta apaga junto os pagamentos e desfazer volta os dois', async () => {
      const dados = dadosIniciais({
        pagamentos: [
          umPagamento({ id: 'pag-luz', alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 } }),
        ],
      })
      const { result } = await renderPronto(dados)

      await act(() => result.current.acoes.apagarConta('luz'))
      expect(gravar()).toHaveBeenCalledTimes(1)
      expect(planosGravados()[0].atualizar).toEqual([
        { aba: 'contas', id: 'luz', campos: { apagadoEm: '2026-12-20' } },
        { aba: 'pagamentos', id: 'pag-luz', campos: { apagadoEm: '2026-12-20' } },
      ])

      await act(() => result.current.desfazer())
      expect(planosGravados().at(-1)?.atualizar).toEqual([
        { aba: 'pagamentos', id: 'pag-luz', campos: { apagadoEm: undefined } },
        { aba: 'contas', id: 'luz', campos: { apagadoEm: undefined } },
      ])
      expect(result.current.dados).toEqual(dados)
    })

    it('salvarConta com 0 parcelas ou dia 32 é recusada', async () => {
      const { result } = await renderPronto()

      await act(async () => {
        await expect(
          result.current.acoes.salvarConta({ ...luz, id: undefined, parcelas: 0 }),
        ).rejects.toThrow('O número de parcelas precisa ser um número inteiro maior que zero.')
        await expect(result.current.acoes.salvarConta({ ...luz, dia: 32 })).rejects.toThrow(
          'O dia precisa estar entre 1 e 31.',
        )
      })
      expect(gravar()).not.toHaveBeenCalled()
    })

    it('salvarMovimentoDivida com valor zero é recusado', async () => {
      const { result } = await renderPronto()

      await act(async () => {
        await expect(
          result.current.acoes.salvarMovimentoDivida({
            ...umMovimentoDivida(),
            id: undefined,
            valor: 0,
          }),
        ).rejects.toThrow('O valor precisa ser maior que zero.')
      })
      expect(gravar()).not.toHaveBeenCalled()
    })

    it('categoria em uso não pode ser apagada (esconder pode)', async () => {
      const casa = umaCategoria()
      const salario = umaCategoria({ id: 'cat-salario', nome: 'Salário', tipo: 'entrada' })
      const livre = umaCategoria({ id: 'cat-livre', nome: 'Livre' })
      const { result } = await renderPronto(
        dadosIniciais({
          categorias: [casa, salario, livre],
          entradas: [umaEntrada({ categoriaId: 'cat-salario' })],
        }),
      )

      await act(async () => {
        await expect(
          result.current.acoes.salvarCategoria({ ...casa, apagadoEm: '2026-12-20' }),
        ).rejects.toThrow('Essa categoria está em uso. Esconda em vez de apagar.')
        await expect(
          result.current.acoes.salvarCategoria({ ...salario, apagadoEm: '2026-12-20' }),
        ).rejects.toThrow('Essa categoria está em uso. Esconda em vez de apagar.')
      })
      expect(gravar()).not.toHaveBeenCalled()

      await act(async () => {
        await result.current.acoes.salvarCategoria({ ...casa, escondida: true })
        await result.current.acoes.salvarCategoria({ ...livre, apagadoEm: '2026-12-20' })
      })
      expect(atualizacoes()).toEqual([
        { aba: 'categorias', id: 'cat-casa', campos: { escondida: true } },
        { aba: 'categorias', id: 'cat-livre', campos: { apagadoEm: '2026-12-20' } },
      ])
    })
  })
})
