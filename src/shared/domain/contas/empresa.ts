// Notas, DAS e DASN da empresa própria (MEI). Ver "Empresas, notas e
// impostos" em docs/superpowers/specs/2026-12-11-contas-design.md.

import { mesDe, somarMeses } from '@/shared/domain/contas/datas'
import { ocorrenciasDoMes, PREFIXO_DAS, type Parcela } from '@/shared/domain/contas/ocorrencias'
import type { Centavos, DadosContas, Data, Mes } from '@/shared/domain/contas/types'

export type StatusDas =
  'pago' | 'pago-com-juros' | 'aberto' | 'vencido' | 'futuro' | 'antes-da-empresa'

function ativo(item: { apagadoEm?: string }): boolean {
  return !item.apagadoEm
}

// Os 12 meses (`YYYY-MM`) de `ano`, de janeiro a dezembro.
function mesesDoAno(ano: number): Mes[] {
  return Array.from({ length: 12 }, (_, i) => somarMeses(`${ano}-01`, i))
}

// Soma das entradas com nota fiscal da empresa, por mês e no ano, mais o
// percentual do limite anual (quando houver). "Nota" = entrada com
// `numeroNota`; sem nota não entra na soma.
export function notasDoAno(
  dados: DadosContas,
  empresaId: string,
  ano: number,
): {
  porMes: { mes: Mes; valor: Centavos }[]
  total: Centavos
  media: Centavos
  percentualLimite?: number
} {
  const empresa = dados.empresas.find((e) => e.id === empresaId)
  const porMes = mesesDoAno(ano).map((mes) => {
    const valor = dados.entradas
      .filter((e) => ativo(e) && e.empresaId === empresaId && e.numeroNota && mesDe(e.data) === mes)
      .reduce((soma, e) => soma + e.valor, 0)
    return { mes, valor }
  })
  const total = porMes.reduce((soma, m) => soma + m.valor, 0)
  const media = Math.round(total / 12)
  const percentualLimite =
    empresa?.limiteAnual !== undefined ? (total / empresa.limiteAnual) * 100 : undefined

  return {
    porMes,
    total,
    media,
    ...(percentualLimite !== undefined && { percentualLimite }),
  }
}

type DetalheDas = {
  mes: Mes
  status: StatusDas
  valorDas: Centavos
  totalPago: Centavos
}

// Ocorrência do DAS da empresa em `mes` (já com o valor e o dia certos,
// calculados por `ocorrenciasDoMes`/`contaDoDas`), se existir.
function ocorrenciaDasDoMes(dados: DadosContas, empresaId: string, mes: Mes): Parcela | undefined {
  return ocorrenciasDoMes(dados, mes).find((p) => p.contaId === PREFIXO_DAS + empresaId)
}

// Soma dos pagamentos cuja `alvo` aponta para a parcela do DAS (ignora
// `apagadoEm`: decisão enquanto a Tarefa 5 de pagamentos não existe).
function totalPagoDaParcela(dados: DadosContas, parcela: Parcela): Centavos {
  return dados.pagamentos
    .filter(
      (p) =>
        p.alvo.tipo === 'parcela' &&
        p.alvo.contaId === parcela.contaId &&
        p.alvo.indice === parcela.indice,
    )
    .reduce((soma, p) => soma + p.valor, 0)
}

function statusDoMes(parcela: Parcela | undefined, totalPago: Centavos, hoje: Data): StatusDas {
  if (!parcela || parcela.anteriorAoInicio) return 'antes-da-empresa'
  if (totalPago > 0) return totalPago > parcela.valor ? 'pago-com-juros' : 'pago'
  if (mesDe(hoje) < parcela.mesCompetencia) return 'futuro'
  return hoje <= parcela.vencimento ? 'aberto' : 'vencido'
}

function detalhesDasDoAno(
  dados: DadosContas,
  empresaId: string,
  ano: number,
  hoje: Data,
): DetalheDas[] {
  return mesesDoAno(ano).map((mes) => {
    const parcela = ocorrenciaDasDoMes(dados, empresaId, mes)
    const totalPago = parcela ? totalPagoDaParcela(dados, parcela) : 0
    return {
      mes,
      status: statusDoMes(parcela, totalPago, hoje),
      valorDas: parcela?.valor ?? 0,
      totalPago,
    }
  })
}

// Status do DAS em cada mês do ano: pago (com ou sem juros), aberto,
// vencido, futuro, ou antes de a empresa/`config.dataInicio` existir.
export function dasDoAno(
  dados: DadosContas,
  empresaId: string,
  ano: number,
  hoje: Data,
): { mes: Mes; status: StatusDas }[] {
  return detalhesDasDoAno(dados, empresaId, ano, hoje).map(({ mes, status }) => ({ mes, status }))
}

// Total pago em DAS no ano (valor efetivamente pago; sem juros embutido) e
// juros pagos por atraso (valor pago acima do DAS daquele mês). Juntos,
// `pago + juros` é o dinheiro realmente desembolsado.
export function impostosDoAno(
  dados: DadosContas,
  empresaId: string,
  ano: number,
  hoje: Data,
): { pago: Centavos; juros: Centavos } {
  return detalhesDasDoAno(dados, empresaId, ano, hoje).reduce(
    (acc, { status, valorDas, totalPago }) => {
      if (status === 'pago') return { pago: acc.pago + totalPago, juros: acc.juros }
      if (status === 'pago-com-juros') {
        return { pago: acc.pago + valorDas, juros: acc.juros + (totalPago - valorDas) }
      }
      return acc
    },
    { pago: 0, juros: 0 },
  )
}

// Empresas com DASN de algum ano anterior ainda não entregue, de
// `max(ano de dasDesde, ano de config.dataInicio)` até o ano anterior ao de
// `hoje`, do mais antigo ao mais recente (uma empresa pode acumular mais de
// um ano pendente).
export function dasnPendentes(
  dados: DadosContas,
  hoje: Data,
): { empresaId: string; ano: number }[] {
  const anoAnterior = Number(hoje.slice(0, 4)) - 1
  const anoInicioConfig = Number(dados.config.dataInicio.slice(0, 4))
  return dados.empresas.filter(ativo).flatMap((e) => {
    const anoInicio = Math.max(Number(e.dasDesde.slice(0, 4)), anoInicioConfig)
    const anosPendentes: number[] = []
    for (let ano = anoInicio; ano <= anoAnterior; ano++) {
      const entregue = dados.entregasDasn.some(
        (d) => ativo(d) && d.empresaId === e.id && d.ano === ano,
      )
      if (!entregue) anosPendentes.push(ano)
    }
    return anosPendentes.map((ano) => ({ empresaId: e.id, ano }))
  })
}
