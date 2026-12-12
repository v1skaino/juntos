// Calendário de fatura do cartão. Ver "Mês da fatura" em
// docs/superpowers/specs/2026-12-11-contas-design.md (seção Cartões).

import { compararDatas, diaAjustado, mesDe, somarMeses } from '@/shared/domain/contas/datas'
import type { Cartao, Data, Mes } from '@/shared/domain/contas/types'

type DiasCartao = Pick<Cartao, 'diaFechamento' | 'diaVencimento'>

// Monta a data do dia `dia` dentro de `mes` (`YYYY-MM`), ajustando ao fim
// do mês quando ele não existe.
function dataNoMes(mes: Mes, dia: number): Data {
  const [anoTexto, mesTexto] = mes.split('-')
  return diaAjustado(Number(anoTexto), Number(mesTexto), dia)
}

// Primeira ocorrência do dia de vencimento estritamente depois de
// `fechamento`: tenta o mesmo mês do fechamento e, se não for depois dele,
// usa o mês seguinte.
function primeiroVencimentoDepois(fechamento: Data, diaVencimento: number): Data {
  const mesFechamento = mesDe(fechamento)
  const candidato = dataNoMes(mesFechamento, diaVencimento)
  return compararDatas(candidato, fechamento) > 0
    ? candidato
    : dataNoMes(somarMeses(mesFechamento, 1), diaVencimento)
}

// Em qual fatura cai uma compra: antes do dia de fechamento, fecha nesse
// ciclo; no dia do fechamento ou depois, no ciclo seguinte. A fatura é
// identificada pelo mês do vencimento.
export function faturaDaCompra(
  dataCompra: Data,
  cartao: DiasCartao,
): { mes: Mes; fechamento: Data; vencimento: Data } {
  const mesCompra = mesDe(dataCompra)
  const fechamentoMesCompra = dataNoMes(mesCompra, cartao.diaFechamento)
  const fechamento =
    compararDatas(dataCompra, fechamentoMesCompra) < 0
      ? fechamentoMesCompra
      : dataNoMes(somarMeses(mesCompra, 1), cartao.diaFechamento)

  const vencimento = primeiroVencimentoDepois(fechamento, cartao.diaVencimento)

  return { mes: mesDe(vencimento), fechamento, vencimento }
}

// Inverso de `faturaDaCompra`: as datas da fatura cujo vencimento cai em
// `mes`.
export function datasDaFatura(
  mes: Mes,
  cartao: DiasCartao,
): { fechamento: Data; vencimento: Data } {
  const vencimento = dataNoMes(mes, cartao.diaVencimento)
  const fechamentoMesmoMes = dataNoMes(mes, cartao.diaFechamento)
  const fechamento =
    compararDatas(fechamentoMesmoMes, vencimento) < 0
      ? fechamentoMesmoMes
      : dataNoMes(somarMeses(mes, -1), cartao.diaFechamento)

  return { fechamento, vencimento }
}

// Mês da fatura `n` ciclos depois (ou antes, com `n` negativo) de `mes`.
export function faturaSeguinte(mes: Mes, n: number): Mes {
  return somarMeses(mes, n)
}
