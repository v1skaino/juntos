// Calendário de fatura do cartão. Ver "Mês da fatura" em
// docs/superpowers/specs/2026-12-11-contas-design.md (seção Cartões).
//
// O mês do vencimento é decidido pelos dias **configurados** (não pelas
// datas já ajustadas ao fim do mês): se `diaVencimento > diaFechamento`, o
// vencimento cai no mesmo mês do fechamento; senão, no mês seguinte. Só
// depois disso cada data é ajustada ao fim do mês com `diaAjustado`. Isso
// garante que mês do fechamento ↔ mês da fatura seja uma bijeção — sem essa
// regra, comparar as datas já clampadas pode fazer dois fechamentos
// seguintes caírem na mesma fatura (ex.: fecha dia 30/vence dia 31: abril e
// maio fechariam os dois no dia 30, e um vencimento "dia 31" clampado
// colidiria).

import { compararDatas, diaAjustado, mesDe, somarMeses } from '@/shared/domain/contas/datas'
import type { Cartao, Data, Mes } from '@/shared/domain/contas/types'

type DiasCartao = Pick<Cartao, 'diaFechamento' | 'diaVencimento'>

// Monta a data do dia `dia` dentro de `mes` (`YYYY-MM`), ajustando ao fim
// do mês quando ele não existe.
function dataNoMes(mes: Mes, dia: number): Data {
  const [anoTexto, mesTexto] = mes.split('-')
  return diaAjustado(Number(anoTexto), Number(mesTexto), dia)
}

// Mês do vencimento de uma fatura cujo fechamento é em `mesFechamento`,
// decidido pelos dias configurados (não pelas datas já ajustadas).
function mesDoVencimento(mesFechamento: Mes, cartao: DiasCartao): Mes {
  return cartao.diaVencimento > cartao.diaFechamento ? mesFechamento : somarMeses(mesFechamento, 1)
}

// Mês do fechamento de uma fatura cujo vencimento é em `mesVencimento`
// (inverso de `mesDoVencimento`).
function mesDoFechamento(mesVencimento: Mes, cartao: DiasCartao): Mes {
  return cartao.diaVencimento > cartao.diaFechamento ? mesVencimento : somarMeses(mesVencimento, -1)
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
  const mesFechamento =
    compararDatas(dataCompra, fechamentoMesCompra) < 0 ? mesCompra : somarMeses(mesCompra, 1)
  const fechamento = dataNoMes(mesFechamento, cartao.diaFechamento)

  const mesVencimento = mesDoVencimento(mesFechamento, cartao)
  const vencimento = dataNoMes(mesVencimento, cartao.diaVencimento)

  return { mes: mesVencimento, fechamento, vencimento }
}

// Inverso de `faturaDaCompra`: as datas da fatura cujo vencimento cai em
// `mes`.
export function datasDaFatura(
  mes: Mes,
  cartao: DiasCartao,
): { fechamento: Data; vencimento: Data } {
  const vencimento = dataNoMes(mes, cartao.diaVencimento)
  const fechamento = dataNoMes(mesDoFechamento(mes, cartao), cartao.diaFechamento)

  return { fechamento, vencimento }
}

// Uma data de compra que cai na fatura `mes`: a véspera do fechamento dela
// (usada quando se escolhe a fatura de uma parcela em vez da data da compra).
export function dataDeCompraDaFatura(mes: Mes, cartao: DiasCartao): Data {
  const [ano, mes1a12, dia] = datasDaFatura(mes, cartao).fechamento.split('-').map(Number)
  const vespera = new Date(Date.UTC(ano, mes1a12 - 1, dia - 1))
  return vespera.toISOString().slice(0, 10)
}

// Mês da fatura `n` ciclos depois (ou antes, com `n` negativo) de `mes`.
export function faturaSeguinte(mes: Mes, n: number): Mes {
  return somarMeses(mes, n)
}
