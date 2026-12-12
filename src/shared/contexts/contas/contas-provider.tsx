import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { mesDe } from '@/shared/domain/contas/datas'
import {
  aplicarPlano,
  editarRegra,
  garantirFaturasPagasIntactas,
  type Agora,
  type EscopoEdicao,
  type PlanoDeEscrita,
} from '@/shared/domain/contas/editar-regra'
import { faturaDoMes, validarAjuste, validarPagamentoFatura } from '@/shared/domain/contas/faturas'
import { novoId } from '@/shared/domain/contas/ids'
import { contasComDas } from '@/shared/domain/contas/ocorrencias'
import {
  desmarcarPagamento,
  estadoDaParcela,
  pagamentosDeParcelasApagadas,
  planoPagarComCartao,
} from '@/shared/domain/contas/pagamentos'
import { alocarDevolucao, contasPorPessoa } from '@/shared/domain/contas/pessoas'
import { validarCartao, validarConta, validarMovimento } from '@/shared/domain/contas/validacoes'
import type {
  AjusteFatura,
  Cartao,
  Categoria,
  Config,
  Conta,
  DadosContas,
  Entrada,
  EntregaDasn,
  MovimentoDivida,
  Pagamento,
  Preferencia,
  Registro,
} from '@/shared/domain/contas/types'
import { useSession } from '@/shared/hooks/use-session'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { contasService } from '@/shared/service/contas/service'
import { hojeLocal } from '@/shared/utils/hoje-local'
import {
  ContasContext,
  type AcoesContas,
  type ContasContextValue,
  type ContasStatus,
  type ParaSalvar,
} from './context'

// Por quanto tempo a última exclusão ainda pode ser desfeita.
const PRAZO_DESFAZER_MS = 10_000

type AbaDeRegistros = Exclude<keyof DadosContas, 'config'>

// O que uma ação monta a partir dos dados atuais: o plano de escrita, a
// config nova (a aba de configuração não tem `id`, vai à parte), o valor
// devolvido a quem chamou e se é uma exclusão (que pode ser desfeita).
type Montagem<T> = {
  plano: PlanoDeEscrita
  config?: Config
  resultado?: T
  exclusao?: boolean
}

const PLANO_VAZIO: PlanoDeEscrita = { inserir: {}, atualizar: [] }

const MENSAGEM_JA_PAGA = 'Essa conta já está paga.'

const CAMPOS_DE_REGISTRO = new Set(['id', 'criadoEm', 'criadoPor'])

function novoRegistro(agora: Agora): Registro {
  return { id: agora.id(), criadoEm: agora.hoje, criadoPor: agora.quem }
}

function lista(dados: DadosContas, aba: AbaDeRegistros): Registro[] {
  return dados[aba] as Registro[]
}

// Campos que mudaram de `anterior` para `novo` (fora id/criadoEm/criadoPor).
// Campo que sumiu em `novo` vem como `undefined`, o que limpa a célula.
function diferencas(anterior: object, novo: object): Record<string, unknown> {
  const a = anterior as Record<string, unknown>
  const n = novo as Record<string, unknown>
  const campos: Record<string, unknown> = {}
  for (const chave of new Set([...Object.keys(a), ...Object.keys(n)])) {
    if (CAMPOS_DE_REGISTRO.has(chave)) continue
    if (JSON.stringify(a[chave]) !== JSON.stringify(n[chave])) campos[chave] = n[chave]
  }
  return campos
}

// Plano que desfaz `plano` aplicado sobre `anterior`: o que foi inserido é
// marcado como apagado e cada campo atualizado volta ao valor de antes
// (`undefined` = célula vazia de novo).
function planoInverso(anterior: DadosContas, plano: PlanoDeEscrita, hoje: string): PlanoDeEscrita {
  const atualizar: PlanoDeEscrita['atualizar'] = []
  for (const [aba, itens] of Object.entries(plano.inserir)) {
    if (aba === 'config' || !Array.isArray(itens)) continue
    for (const item of itens as Registro[]) {
      atualizar.push({ aba: aba as AbaDeRegistros, id: item.id, campos: { apagadoEm: hoje } })
    }
  }
  for (const { aba, id, campos } of [...plano.atualizar].reverse()) {
    if (aba === 'config') continue
    const item = lista(anterior, aba).find((i) => i.id === id) as
      Record<string, unknown> | undefined
    const antes: Record<string, unknown> = {}
    for (const campo of Object.keys(campos)) antes[campo] = item?.[campo]
    atualizar.push({ aba, id, campos: antes })
  }
  return { inserir: {}, atualizar }
}

function planoVazio(plano: PlanoDeEscrita): boolean {
  const insere = Object.entries(plano.inserir).some(
    ([aba, itens]) => aba !== 'config' && Array.isArray(itens) && itens.length > 0,
  )
  return !insere && plano.atualizar.every((a) => Object.keys(a.campos).length === 0)
}

// Cria (sem `id`) ou atualiza só os campos que mudaram de um registro.
function montarSalvar<T extends Registro>(
  dados: DadosContas,
  agora: Agora,
  aba: AbaDeRegistros,
  item: ParaSalvar<T>,
): Montagem<T> {
  const existente = item.id ? lista(dados, aba).find((i) => i.id === item.id) : undefined
  if (!existente) {
    const novo = { ...item, ...novoRegistro(agora), ...(item.id && { id: item.id }) } as T
    return { plano: { inserir: { [aba]: [novo] }, atualizar: [] }, resultado: novo }
  }

  const campos = diferencas(existente, item)
  if (Object.keys(campos).length === 0) {
    return { plano: PLANO_VAZIO, resultado: existente as T }
  }
  const plano: PlanoDeEscrita = { inserir: {}, atualizar: [{ aba, id: existente.id, campos }] }
  const salvo = lista(aplicarPlano(dados, plano), aba).find((i) => i.id === existente.id) as T
  return { plano, resultado: salvo, exclusao: !!campos.apagadoEm && !existente.apagadoEm }
}

type ContasProviderProps = {
  children: ReactNode
}

// Dados das contas da planilha ativa e as ações que mexem neles. Cada ação
// valida com o domínio (erro de validação rejeita sem gravar), aplica a
// mudança em memória na hora (otimista), grava na planilha e, se a gravação
// falhar (talvez no meio do plano), relê a planilha — ou, se nem isso der,
// volta os dados ao que eram — e repassa o erro para a tela. As ações
// (e as recargas) rodam numa fila, uma de cada vez, sempre sobre os dados
// mais recentes.
function ContasProvider({ children }: ContasProviderProps) {
  const { user } = useSession()
  const { active } = useSpreadsheet()
  const planilhaId = active?.id ?? null

  const [status, setStatus] = useState<ContasStatus>('loading')
  const [dados, setDados] = useState<DadosContas | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Lidos de dentro das ações via ref, para elas serem estáveis e sempre
  // verem o valor mais novo (inclusive o que outra ação da fila acabou de
  // aplicar, antes do React renderizar).
  const dadosRef = useRef<DadosContas | null>(null)
  const planilhaRef = useRef(planilhaId)
  // De qual planilha vieram os dados em memória.
  const planilhaDosDadosRef = useRef<string | null>(null)
  const quemRef = useRef(user?.email ?? 'junto')
  useEffect(() => {
    quemRef.current = user?.email ?? 'junto'
  }, [user])

  const filaRef = useRef<Promise<unknown>>(Promise.resolve())
  const exclusaoRef = useRef<{
    plano: PlanoDeEscrita
    timer: ReturnType<typeof setTimeout>
  } | null>(null)

  const definirDados = useCallback((novos: DadosContas | null) => {
    dadosRef.current = novos
    setDados(novos)
  }, [])

  const enfileirar = useCallback(<T,>(tarefa: () => Promise<T>): Promise<T> => {
    const resultado = filaRef.current.then(tarefa)
    filaRef.current = resultado.catch(() => undefined)
    return resultado
  }, [])

  const esquecerExclusao = useCallback(() => {
    if (exclusaoRef.current) clearTimeout(exclusaoRef.current.timer)
    exclusaoRef.current = null
  }, [])

  useEffect(() => esquecerExclusao, [esquecerExclusao])

  const executar = useCallback(
    <T,>(montar: (dados: DadosContas, agora: Agora) => Montagem<T>): Promise<T> =>
      enfileirar(async () => {
        const anterior = dadosRef.current
        const id = planilhaRef.current
        if (planilhaDosDadosRef.current !== null && planilhaDosDadosRef.current !== id) {
          throw new Error('A planilha mudou. Tente de novo.')
        }
        if (!anterior || !id) throw new Error('Os dados das contas ainda não carregaram.')

        const agora: Agora = { hoje: hojeLocal(), quem: quemRef.current, id: novoId }
        const { plano, config, resultado, exclusao } = montar(anterior, agora)

        // Nada a gravar: não mexe nos dados nem no "desfazer" pendente.
        if (planoVazio(plano) && !config) return resultado as T

        const aplicado = aplicarPlano(anterior, plano)
        definirDados(config ? { ...aplicado, config } : aplicado)
        try {
          // O plano inteiro numa só chamada atômica (tudo ou nada).
          if (!planoVazio(plano)) await contasService.gravarPlanoAtomico(id, plano)
          if (config) await contasService.salvarConfig(id, config)
        } catch (err) {
          // A planilha é a verdade (outra pessoa pode ter gravado algo).
          let depoisDaFalha = anterior
          try {
            depoisDaFalha = await contasService.lerTudo(id)
          } catch {
            // sem conseguir reler, fica com os dados de antes da ação
          }
          if (planilhaRef.current === id) definirDados(depoisDaFalha)
          throw err
        }

        // Qualquer outra mudança gravada encerra o "desfazer" da exclusão
        // anterior (o inverso dela poderia atropelar o que veio depois).
        esquecerExclusao()
        if (exclusao) {
          exclusaoRef.current = {
            plano: planoInverso(anterior, plano, agora.hoje),
            timer: setTimeout(() => {
              exclusaoRef.current = null
            }, PRAZO_DESFAZER_MS),
          }
        }
        return resultado as T
      }),
    [enfileirar, definirDados, esquecerExclusao],
  )

  const carregar = useCallback(
    () =>
      enfileirar(async () => {
        const id = planilhaRef.current
        if (!id) {
          setError('Nenhuma planilha ativa.')
          setStatus('error')
          return
        }
        if (!dadosRef.current) setStatus('loading')
        try {
          const lidos = await contasService.lerTudo(id)
          if (planilhaRef.current !== id) return
          planilhaDosDadosRef.current = id
          definirDados(lidos)
          setError(null)
          setStatus('ready')
        } catch (err) {
          if (planilhaRef.current !== id) return
          // Falhou a primeira leitura desta planilha: nenhum dado em memória
          // é dela, então ações na fila caem em "ainda não carregaram".
          if (planilhaDosDadosRef.current !== id) planilhaDosDadosRef.current = null
          setError(err instanceof Error ? err.message : 'Não foi possível carregar as contas')
          // Com dados já carregados, uma recarga que falha mantém a tela.
          if (!dadosRef.current) setStatus('error')
        }
      }),
    [enfileirar, definirDados],
  )

  // Carrega ao montar (e se a planilha ativa mudar). Via microtask para a
  // troca de estado não acontecer de forma síncrona dentro do efeito.
  useEffect(() => {
    planilhaRef.current = planilhaId
    void Promise.resolve()
      .then(() => {
        // Trocou de planilha: nada da antiga continua na tela nem pode ser
        // desfeito (ações da antiga ainda na fila são recusadas em `executar`).
        if (planilhaDosDadosRef.current !== null && planilhaDosDadosRef.current !== planilhaId) {
          esquecerExclusao()
          definirDados(null)
          setStatus('loading')
        }
      })
      .then(carregar)
  }, [planilhaId, carregar, esquecerExclusao, definirDados])

  const desfazer = useCallback(async () => {
    const pendente = exclusaoRef.current
    if (!pendente) return
    esquecerExclusao()
    await executar(() => ({ plano: pendente.plano }))
  }, [executar, esquecerExclusao])

  const acoes = useMemo<AcoesContas>(() => {
    const salvar =
      <T extends Registro>(aba: AbaDeRegistros) =>
      (item: ParaSalvar<T>) =>
        executar<T>((d, agora) => montarSalvar<T>(d, agora, aba, item))

    return {
      // Cartão com compras só pode ser arquivado; mudar fechamento/vencimento
      // não pode mover compras de/para uma fatura já paga.
      salvarCartao: (cartao) =>
        executar<Cartao>((d, agora) => {
          validarCartao(cartao)
          const montagem = montarSalvar<Cartao>(d, agora, 'cartoes', cartao)
          if (montagem.exclusao) {
            const temCompras = d.contas.some((c) => !c.apagadoEm && c.cartaoId === cartao.id)
            if (temCompras) throw new Error('Esse cartão tem compras. Arquive em vez de apagar.')
          } else {
            garantirFaturasPagasIntactas(d, aplicarPlano(d, montagem.plano), agora.hoje)
          }
          return montagem
        }),
      salvarEntrada: salvar('entradas'),
      salvarRecebimento: salvar('recebimentos'),
      salvarMovimentoDivida: (movimento) =>
        executar<MovimentoDivida>((d, agora) => {
          validarMovimento(movimento)
          return montarSalvar<MovimentoDivida>(d, agora, 'movimentosDivida', movimento)
        }),
      salvarPessoa: salvar('pessoas'),
      // Categoria em uso (conta, entrada ou recebimento ativos) só pode ser
      // escondida.
      salvarCategoria: (categoria) =>
        executar<Categoria>((d, agora) => {
          const montagem = montarSalvar<Categoria>(d, agora, 'categorias', categoria)
          if (montagem.exclusao) {
            const usa = (i: { apagadoEm?: string; categoriaId: string }) =>
              !i.apagadoEm && i.categoriaId === categoria.id
            if (d.contas.some(usa) || d.entradas.some(usa) || d.recebimentos.some(usa)) {
              throw new Error('Essa categoria está em uso. Esconda em vez de apagar.')
            }
          }
          return montagem
        }),
      salvarEmpresa: salvar('empresas'),

      salvarConta: (conta, escopo: EscopoEdicao = 'todos', indice = 1) =>
        executar<void>((d, agora) => {
          validarConta(conta)
          const existente = conta.id
            ? contasComDas(d).find((c) => c.id === conta.id && !c.apagadoEm)
            : undefined
          let plano: PlanoDeEscrita
          if (!existente) {
            plano = montarSalvar<Conta>(d, agora, 'contas', conta).plano
          } else {
            const mudancas = diferencas(existente, conta) as Partial<Conta>
            if (Object.keys(mudancas).length === 0) return { plano: PLANO_VAZIO }
            plano = editarRegra(d, existente.id, indice, mudancas, escopo, agora)
          }
          garantirFaturasPagasIntactas(d, aplicarPlano(d, plano), agora.hoje)
          return { plano }
        }),

      apagarConta: (id, escopo: EscopoEdicao = 'todos', indice = 1) =>
        executar<void>((d, agora) => {
          const regra = editarRegra(d, id, indice, { apagadoEm: agora.hoje }, escopo, agora)
          const depois = aplicarPlano(d, regra)
          garantirFaturasPagasIntactas(d, depois, agora.hoje)
          // Os pagamentos das parcelas apagadas vão junto (e voltam no desfazer).
          const plano: PlanoDeEscrita = {
            ...regra,
            atualizar: [...regra.atualizar, ...pagamentosDeParcelasApagadas(d, depois, agora.hoje)],
          }
          return { plano, exclusao: true }
        }),

      pagarParcela: (parcela, valor, data) =>
        executar<void>((d, agora) => {
          if (parcela.cartaoId) {
            throw new Error('Parcela no cartão é paga junto com a fatura.')
          }
          if (estadoDaParcela(parcela, d, agora.hoje).pagamento) throw new Error(MENSAGEM_JA_PAGA)
          const pagamento: Pagamento = {
            ...novoRegistro(agora),
            alvo: { tipo: 'parcela', contaId: parcela.contaId, indice: parcela.indice },
            valor,
            data,
            quem: agora.quem,
          }
          return { plano: { inserir: { pagamentos: [pagamento] }, atualizar: [] } }
        }),

      pagarFatura: (cartaoId, mes, valor, data) =>
        executar<void>((d, agora) => {
          const fatura = faturaDoMes(d, cartaoId, mes, agora.hoje)
          if (fatura.pagamento) throw new Error('Essa fatura já está paga.')
          const validacao = validarPagamentoFatura(fatura.total, valor)
          if (!validacao.ok) throw new Error(validacao.mensagem)
          const pagamento: Pagamento = {
            ...novoRegistro(agora),
            alvo: { tipo: 'fatura', cartaoId, mes },
            valor,
            data,
            quem: agora.quem,
          }
          return { plano: { inserir: { pagamentos: [pagamento] }, atualizar: [] } }
        }),

      ajustarFatura: (cartaoId, mes, valorBanco, tipo) =>
        executar<void>((d, agora) => {
          const fatura = faturaDoMes(d, cartaoId, mes, agora.hoje)
          // Com a fatura paga, o ajuste mudaria o total e o valor pago poderia
          // ficar menor que ele.
          if (fatura.pagamento) {
            throw new Error('Essa fatura já está paga. Desmarque o pagamento da fatura primeiro.')
          }
          const validacao = validarAjuste(fatura.somaLancada, valorBanco)
          if (!validacao.ok) throw new Error(validacao.mensagem)
          const ajuste: AjusteFatura = { ...novoRegistro(agora), cartaoId, mes, valorBanco, tipo }
          return { plano: { inserir: { ajustesFatura: [ajuste] }, atualizar: [] } }
        }),

      pagarComCartao: (parcela, opcoes) =>
        executar<void>((d, agora) => {
          const conta = contasComDas(d).find((c) => c.id === parcela.contaId)
          if (!conta) throw new Error(`Conta ${parcela.contaId} não encontrada`)
          if (!parcela.cartaoId && estadoDaParcela(parcela, d, agora.hoje).pagamento) {
            throw new Error(MENSAGEM_JA_PAGA)
          }
          const gerado = planoPagarComCartao(parcela, conta, opcoes, agora)
          const plano: PlanoDeEscrita = {
            inserir: { contas: [gerado.conta], pagamentos: [gerado.pagamento] },
            atualizar: [],
          }
          garantirFaturasPagasIntactas(d, aplicarPlano(d, plano), agora.hoje)
          return { plano }
        }),

      desmarcarPagamento: (id) =>
        executar<void>((d, agora) => ({
          plano: { inserir: {}, atualizar: desmarcarPagamento(d, id, agora).atualizar },
          exclusao: true,
        })),

      receber: (recebimentoId, mes, valor, data) =>
        executar<void>((d, agora) => {
          const recebimento = d.recebimentos.find((r) => r.id === recebimentoId && !r.apagadoEm)
          if (!recebimento) throw new Error(`Recebimento ${recebimentoId} não encontrado`)
          const jaRecebido = d.entradas.some(
            (e) => !e.apagadoEm && e.recebimentoId === recebimentoId && e.mesRecebimento === mes,
          )
          if (jaRecebido) throw new Error('Esse recebimento já foi marcado neste mês.')
          const entrada: Entrada = {
            ...novoRegistro(agora),
            descricao: recebimento.descricao,
            valor,
            data,
            dono: recebimento.dono,
            categoriaId: recebimento.categoriaId,
            ...(recebimento.empresaId && { empresaId: recebimento.empresaId }),
            recebimentoId,
            mesRecebimento: mes,
          }
          return { plano: { inserir: { entradas: [entrada] }, atualizar: [] } }
        }),

      devolucao: (pessoaId, valor, data, escolha, qual) =>
        executar<void>((d, agora) => {
          if (valor <= 0) throw new Error('O valor precisa ser maior que zero.')
          const mes = mesDe(data)
          const candidatas = contasPorPessoa(d, mes, agora.hoje).filter(
            (c) =>
              c.pessoaId === pessoaId &&
              c.total > 0 &&
              (!qual?.sentido || c.sentido === qual.sentido) &&
              (!qual?.credor || c.credor === qual.credor),
          )
          if (candidatas.length === 0) throw new Error('Não há nada em aberto com essa pessoa.')
          if (candidatas.length > 1) {
            throw new Error('Escolha a qual dívida essa devolução se refere.')
          }
          const conta = candidatas[0]
          const movimento: MovimentoDivida = {
            ...novoRegistro(agora),
            pessoaId,
            sentido: conta.sentido,
            tipo: 'abatimento',
            valor,
            data,
            descricao: 'Devolução',
            credor: conta.credor,
            alocacao: alocarDevolucao(conta, valor, mes, escolha),
          }
          return { plano: { inserir: { movimentosDivida: [movimento] }, atualizar: [] } }
        }),

      marcarDasn: (empresaId, ano, data) =>
        executar<void>((d, agora) => {
          const jaEntregue = d.entregasDasn.some(
            (e) => !e.apagadoEm && e.empresaId === empresaId && e.ano === ano,
          )
          if (jaEntregue) return { plano: PLANO_VAZIO }
          const entrega: EntregaDasn = { ...novoRegistro(agora), empresaId, ano, entregueEm: data }
          return { plano: { inserir: { entregasDasn: [entrega] }, atualizar: [] } }
        }),

      salvarConfig: (config) => executar<void>(() => ({ plano: PLANO_VAZIO, config })),

      salvarTema: (tema) =>
        executar<void>((d, agora) => {
          const existente = d.preferencias.find((p) => p.email === agora.quem && !p.apagadoEm)
          if (existente) {
            if (existente.tema === tema) return { plano: PLANO_VAZIO }
            return {
              plano: {
                inserir: {},
                atualizar: [{ aba: 'preferencias', id: existente.id, campos: { tema } }],
              },
            }
          }
          const preferencia: Preferencia = { ...novoRegistro(agora), email: agora.quem, tema }
          return { plano: { inserir: { preferencias: [preferencia] }, atualizar: [] } }
        }),
    }
  }, [executar])

  const value = useMemo<ContasContextValue>(
    () => ({ status, dados, error, recarregar: carregar, acoes, desfazer }),
    [status, dados, error, carregar, acoes, desfazer],
  )

  return <ContasContext.Provider value={value}>{children}</ContasContext.Provider>
}

export { ContasProvider }
