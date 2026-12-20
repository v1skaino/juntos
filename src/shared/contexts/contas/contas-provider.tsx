import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as comandos from '@/shared/domain/contas/comandos'
import { lista, type AbaDeRegistros, type ResultadoComando } from '@/shared/domain/contas/comandos'
import { aplicarPlano, type Agora, type PlanoDeEscrita } from '@/shared/domain/contas/editar-regra'
import { novoId } from '@/shared/domain/contas/ids'
import type { DadosContas, Registro } from '@/shared/domain/contas/types'
import { useSession } from '@/shared/hooks/use-session'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { contasService } from '@/shared/service/contas/service'
import { hojeLocal } from '@/shared/utils/hoje-local'
import {
  ContasContext,
  type AcoesContas,
  type ContasContextValue,
  type ContasStatus,
} from './context'

// Por quanto tempo a última exclusão ainda pode ser desfeita.
const PRAZO_DESFAZER_MS = 10_000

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

type ContasProviderProps = {
  children: ReactNode
}

// Dados das contas da planilha ativa e as ações que mexem neles. Cada ação
// roda o comando do domínio (regra violada rejeita sem gravar), aplica a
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
    <T,>(comando: (dados: DadosContas, agora: Agora) => ResultadoComando<T>): Promise<T> =>
      enfileirar(async () => {
        const anterior = dadosRef.current
        const id = planilhaRef.current
        if (planilhaDosDadosRef.current !== null && planilhaDosDadosRef.current !== id) {
          throw new Error('A planilha mudou. Tente de novo.')
        }
        if (!anterior || !id) throw new Error('Os dados das contas ainda não carregaram.')

        const agora: Agora = { hoje: hojeLocal(), quem: quemRef.current, id: novoId }
        const { plano, config, valor, exclusao } = comando(anterior, agora)

        // Nada a gravar: não mexe nos dados nem no "desfazer" pendente.
        if (planoVazio(plano) && !config) return valor as T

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
        return valor as T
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

  // Cada ação só executa o comando do domínio com os dados mais recentes.
  const acoes = useMemo<AcoesContas>(
    () => ({
      salvarCartao: (cartao) => executar((d, agora) => comandos.salvarCartao(d, cartao, agora)),
      salvarEntrada: (entrada) => executar((d, agora) => comandos.salvarEntrada(d, entrada, agora)),
      salvarRecebimento: (recebimento, escopo, mes) =>
        executar((d, agora) => comandos.salvarRecebimento(d, recebimento, escopo, mes, agora)),
      salvarMovimentoDivida: (movimento) =>
        executar((d, agora) => comandos.salvarMovimentoDivida(d, movimento, agora)),
      salvarPessoa: (pessoa) => executar((d, agora) => comandos.salvarPessoa(d, pessoa, agora)),
      salvarCategoria: (categoria) =>
        executar((d, agora) => comandos.salvarCategoria(d, categoria, agora)),
      salvarEmpresa: (empresa) => executar((d, agora) => comandos.salvarEmpresa(d, empresa, agora)),
      salvarConta: (conta, escopo, indice) =>
        executar((d, agora) => comandos.salvarConta(d, conta, escopo, indice, agora)),
      apagarConta: (id, escopo, indice) =>
        executar((d, agora) => comandos.apagarConta(d, id, escopo, indice, agora)),
      pagarParcela: (parcela, valor, data) =>
        executar((d, agora) => comandos.pagarParcela(d, parcela, valor, data, agora)),
      pagarFatura: (cartaoId, mes, valor, data) =>
        executar((d, agora) => comandos.pagarFatura(d, cartaoId, mes, valor, data, agora)),
      ajustarFatura: (cartaoId, mes, valorBanco, tipo) =>
        executar((d, agora) => comandos.ajustarFatura(d, cartaoId, mes, valorBanco, tipo, agora)),
      pagarComCartao: (parcela, opcoes) =>
        executar((d, agora) => comandos.pagarComCartao(d, parcela, opcoes, agora)),
      desmarcarPagamento: (id) => executar((d, agora) => comandos.desmarcarPagamento(d, id, agora)),
      pausarRecebimento: (recebimentoId, mes) =>
        executar((d) => comandos.pausarRecebimento(d, recebimentoId, mes)),
      retomarRecebimento: (recebimentoId, mes) =>
        executar((d) => comandos.retomarRecebimento(d, recebimentoId, mes)),
      receber: (recebimentoId, mes, valor, data) =>
        executar((d, agora) => comandos.receber(d, recebimentoId, mes, valor, data, agora)),
      devolucao: (pessoaId, valor, data, escolha, conta) =>
        executar((d, agora) => comandos.devolucao(d, pessoaId, valor, data, escolha, conta, agora)),
      marcarDasn: (empresaId, ano, data) =>
        executar((d, agora) => comandos.marcarDasn(d, empresaId, ano, data, agora)),
      salvarConfig: (config) => executar((d) => comandos.salvarConfig(d, config)),
      salvarTema: (tema) => executar((d, agora) => comandos.salvarTema(d, tema, agora)),
    }),
    [executar],
  )

  const value = useMemo<ContasContextValue>(
    () => ({ status, dados, error, recarregar: carregar, acoes, desfazer }),
    [status, dados, error, carregar, acoes, desfazer],
  )

  return <ContasContext.Provider value={value}>{children}</ContasContext.Provider>
}

export { ContasProvider }
