import { useMemo } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { mesDe, somarMeses, ultimosMeses } from '@/shared/domain/contas/datas'
import type { EscopoEdicao } from '@/shared/domain/contas/editar-regra'
import { contasComDas, parcelasDaConta, type Parcela } from '@/shared/domain/contas/ocorrencias'
import { estadoDaParcela, type EstadoDaParcela } from '@/shared/domain/contas/pagamentos'
import { resumoDoMes, type Critica } from '@/shared/domain/contas/resumo'
import type { Centavos, Conta, DadosContas, Data, Mes } from '@/shared/domain/contas/types'
import { useAcao, type ResultadoAcao } from '@/shared/hooks/use-acao'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import { hojeLocal } from '@/shared/utils/hoje-local'

const MESES_DO_HISTORICO = 3

export type DetalheDaConta = {
  conta: Conta
  parcela: Parcela
  estado: EstadoDaParcela
  categoria: string | undefined
  /** Os últimos meses antes do da parcela, do mais recente ao mais antigo. */
  historico: { mes: Mes; valor: Centavos }[]
  critica: Critica | undefined
}

type UseDetalheConta = {
  hoje: Data
  detalhe: DetalheDaConta | null
  pagar: ResultadoAcao<[Centavos, Data]>
  desmarcar: ResultadoAcao<[string]>
  apagar: ResultadoAcao<[EscopoEdicao]>
}

// Parcela pedida (`?indice=n`); sem ela (ou inválida), a do mês de hoje — ou
// a próxima, ou a última, se a conta já acabou.
function escolherParcela(
  conta: Conta,
  dados: DadosContas,
  indice: number,
  hoje: Data,
): Parcela | undefined {
  const mesHoje = mesDe(hoje)
  const doIndice = somarMeses(mesDe(conta.data), Math.max(1, indice) + 2)
  const horizonte = doIndice > mesHoje ? doIndice : somarMeses(mesHoje, 1)
  const parcelas = parcelasDaConta(conta, dados, horizonte)
  const pedida = parcelas.find((p) => p.indice === indice)
  if (pedida) return pedida
  return parcelas.find((p) => p.mesCompetencia >= mesHoje) ?? parcelas[parcelas.length - 1]
}

function montarDetalhe(
  dados: DadosContas,
  contaId: string,
  indice: number,
  hoje: Data,
): DetalheDaConta | null {
  const conta = contasComDas(dados).find((c) => c.id === contaId)
  if (!conta) return null
  const parcela = escolherParcela(conta, dados, indice, hoje)
  if (!parcela) return null

  const anteriores = parcelasDaConta(conta, dados, parcela.mesCompetencia)
  const historico = ultimosMeses(parcela.mesCompetencia, MESES_DO_HISTORICO)
    .reverse()
    .map((mes) => {
      const doMes = anteriores.filter((p) => p.mesCompetencia === mes)
      return { mes, doMes }
    })
    .filter(({ doMes }) => doMes.length > 0)
    .map(({ mes, doMes }) => ({ mes, valor: doMes.reduce((soma, p) => soma + p.valor, 0) }))

  const critica = resumoDoMes(dados, parcela.mesCompetencia, 'casal', hoje).criticas.find(
    (c) => c.tipo === 'conta' && c.id === conta.id,
  )

  return {
    conta,
    parcela,
    estado: estadoDaParcela(parcela, dados, hoje),
    categoria: dados.categorias.find((c) => c.id === conta.categoriaId)?.nome,
    historico,
    critica,
  }
}

// Detalhe de uma conta (`/contas/:contaId?indice=n`): a parcela, o estado
// dela, o histórico dos últimos meses e as ações de pagar, desmarcar e
// apagar.
export function useDetalheConta(): UseDetalheConta {
  useCena('topo')

  const { contaId = '' } = useParams()
  const [busca] = useSearchParams()
  const { dados, acoes } = useContas()
  const hoje = hojeLocal()
  const indice = Number(busca.get('indice') ?? '') || 0

  const detalhe = useMemo(
    () => (dados ? montarDetalhe(dados, contaId, indice, hoje) : null),
    [dados, contaId, indice, hoje],
  )

  const pagar = useAcao(async (valor: Centavos, data: Data) => {
    if (detalhe) await acoes.pagarParcela(detalhe.parcela, valor, data)
  })
  const desmarcar = useAcao((pagamentoId: string) => acoes.desmarcarPagamento(pagamentoId))
  const apagar = useAcao(async (escopo: EscopoEdicao) => {
    if (detalhe) await acoes.apagarConta(detalhe.conta.id, escopo, detalhe.parcela.indice)
  })

  return { hoje, detalhe, pagar, desmarcar, apagar }
}
