// Notas, DAS e DASN da empresa própria (MEI). Ver "Empresas, notas e
// impostos" em docs/superpowers/specs/2026-12-11-contas-design.md.

import { mesDe, somarMeses } from '@/shared/domain/contas/datas'
import { ocorrenciasDoMes, PREFIXO_DAS, type Parcela } from '@/shared/domain/contas/ocorrencias'
import { estadoDaParcela } from '@/shared/domain/contas/pagamentos'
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

// Soma das entradas da empresa, por mês e no ano, mais o percentual do
// limite anual (quando houver). Toda entrada com `empresaId` conta (inclusive
// as geradas por "Recebi"): o limite do MEI é sobre o faturamento, então é
// mais seguro contar tudo; `numeroNota` é só informação.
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
      .filter((e) => ativo(e) && e.empresaId === empresaId && mesDe(e.data) === mes)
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
  /** Valor do DAS efetivamente pago (sem juros). */
  pago: Centavos
  juros: Centavos
}

// Ocorrência do DAS da empresa em `mes` (já com o valor e o dia certos,
// calculados por `ocorrenciasDoMes`/`contaDoDas`), se existir.
function ocorrenciaDasDoMes(dados: DadosContas, empresaId: string, mes: Mes): Parcela | undefined {
  return ocorrenciasDoMes(dados, mes).find((p) => p.contaId === PREFIXO_DAS + empresaId)
}

// Status, valor pago e juros do DAS de um mês, pela mesma regra das outras
// contas (`estadoDaParcela`: vale o pagamento mais novo não apagado; pago
// com cartão conta como pago, com os juros marcados naquele momento).
function detalheDoMes(
  dados: DadosContas,
  mes: Mes,
  parcela: Parcela | undefined,
  hoje: Data,
): DetalheDas {
  if (!parcela || parcela.anteriorAoInicio) {
    return { mes, status: 'antes-da-empresa', pago: 0, juros: 0 }
  }
  const estado = estadoDaParcela(parcela, dados, hoje)
  if (estado.pagamento) {
    const pago =
      estado.status === 'paga-via-cartao' ? parcela.valor : estado.pagamento.valor - estado.juros
    const status: StatusDas = estado.juros > 0 ? 'pago-com-juros' : 'pago'
    return { mes, status, pago, juros: estado.juros }
  }
  let status: StatusDas
  if (mesDe(hoje) < parcela.mesCompetencia) status = 'futuro'
  else status = hoje <= parcela.vencimento ? 'aberto' : 'vencido'
  return { mes, status, pago: 0, juros: 0 }
}

function detalhesDasDoAno(
  dados: DadosContas,
  empresaId: string,
  ano: number,
  hoje: Data,
): DetalheDas[] {
  return mesesDoAno(ano).map((mes) =>
    detalheDoMes(dados, mes, ocorrenciaDasDoMes(dados, empresaId, mes), hoje),
  )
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

// Total pago em DAS no ano (valor do DAS pago; sem juros embutido) e juros
// (valor pago acima do DAS daquele mês, ou os juros marcados ao pagar com
// cartão).
export function impostosDoAno(
  dados: DadosContas,
  empresaId: string,
  ano: number,
  hoje: Data,
): { pago: Centavos; juros: Centavos } {
  return detalhesDasDoAno(dados, empresaId, ano, hoje).reduce(
    (acc, { pago, juros }) => ({ pago: acc.pago + pago, juros: acc.juros + juros }),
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
