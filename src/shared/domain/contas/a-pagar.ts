// O que há para pagar num mês (aba "A pagar" da tela Contas): as parcelas
// fora de cartão (inclusive o DAS) e as faturas dos cartões, com a situação
// de cada uma, o quanto falta pagar e o quanto já foi pago. Ver "Contas" em
// docs/superpowers/specs/2026-12-11-identidade-visual-design.md e "Pagar" em
// docs/superpowers/specs/2026-12-11-contas-design.md.

import { compararDatas } from '@/shared/domain/contas/datas'
import { faturaDoMes, type FaturaDoMes } from '@/shared/domain/contas/faturas'
import { contasComDas, ocorrenciasDoMes, type Parcela } from '@/shared/domain/contas/ocorrencias'
import { estadoDaParcela, type EstadoDaParcela } from '@/shared/domain/contas/pagamentos'
import { resumoDoMes, type Critica } from '@/shared/domain/contas/resumo'
import type { Cartao, Centavos, Conta, DadosContas, Data, Mes } from '@/shared/domain/contas/types'

type ItemBase = {
  /** Chave única do item na lista. */
  chave: string
  vencimento: Data
  /** Dias de hoje até o vencimento (negativo = já passou). */
  diasParaVencer: number
  /** Pago: o valor que saiu (pago via cartão: o valor previsto); senão, o previsto. */
  valor: Centavos
  paga: boolean
}

export type ParcelaAPagar = ItemBase & {
  tipo: 'parcela'
  parcela: Parcela
  conta: Conta
  estado: EstadoDaParcela
  /** Conta recorrente acima da média dos últimos meses (`resumoDoMes().criticas`). */
  critica?: Critica
}

export type FaturaAPagar = ItemBase & {
  tipo: 'fatura'
  cartao: Cartao
  fatura: FaturaDoMes
}

export type ItemAPagar = ParcelaAPagar | FaturaAPagar

export type APagarDoMes = {
  /** Em aberto por vencimento; depois as pagas, também por vencimento. */
  itens: ItemAPagar[]
  faltaPagar: Centavos
  /** Pagas no mês, sem as parcelas pagas com cartão (a compra conta na fatura). */
  jaPago: Centavos
  pagas: number
  total: number
}

function ativo(item: { apagadoEm?: string }): boolean {
  return !item.apagadoEm
}

function diaJuliano(d: Data): number {
  const [ano, mes, dia] = d.split('-').map(Number)
  return Date.UTC(ano, mes - 1, dia) / 86_400_000
}

// Dias de `de` até `ate` (negativo quando `ate` já passou).
export function diasEntre(de: Data, ate: Data): number {
  return Math.round(diaJuliano(ate) - diaJuliano(de))
}

function porVencimento(a: ItemAPagar, b: ItemAPagar): number {
  return compararDatas(a.vencimento, b.vencimento) || a.chave.localeCompare(b.chave)
}

// Itens a pagar do mês: parcelas fora de cartão com vencimento no mês (sem as
// anteriores ao início do uso do app) e a fatura de cada cartão ativo que tem
// algo lançado ou já foi paga.
export function aPagarDoMes(dados: DadosContas, mes: Mes, hoje: Data): APagarDoMes {
  const contas = new Map(contasComDas(dados).map((c) => [c.id, c]))
  const criticas = new Map(
    resumoDoMes(dados, mes, 'casal', hoje)
      .criticas.filter((c) => c.tipo === 'conta')
      .map((c) => [c.id, c]),
  )

  const parcelas: ParcelaAPagar[] = []
  for (const parcela of ocorrenciasDoMes(dados, mes)) {
    const conta = contas.get(parcela.contaId)
    if (!conta || parcela.cartaoId || parcela.anteriorAoInicio) continue
    const estado = estadoDaParcela(parcela, dados, hoje)
    const paga = estado.status === 'paga' || estado.status === 'paga-via-cartao'
    const critica = criticas.get(conta.id)
    parcelas.push({
      tipo: 'parcela',
      chave: `parcela:${parcela.contaId}:${parcela.indice}`,
      vencimento: parcela.vencimento,
      diasParaVencer: diasEntre(hoje, parcela.vencimento),
      valor: estado.status === 'paga' && estado.pagamento ? estado.pagamento.valor : parcela.valor,
      paga,
      parcela,
      conta,
      estado,
      ...(critica && { critica }),
    })
  }

  const faturas: FaturaAPagar[] = []
  for (const cartao of dados.cartoes.filter(ativo)) {
    const fatura = faturaDoMes(dados, cartao.id, mes, hoje)
    const paga = fatura.status === 'paga'
    if (!paga && fatura.total <= 0) continue
    faturas.push({
      tipo: 'fatura',
      chave: `fatura:${cartao.id}:${mes}`,
      vencimento: fatura.vencimento,
      diasParaVencer: diasEntre(hoje, fatura.vencimento),
      valor: paga && fatura.pagamento ? fatura.pagamento.valor : fatura.total,
      paga,
      cartao,
      fatura,
    })
  }

  const todos = [...parcelas, ...faturas]
  const abertos = todos.filter((i) => !i.paga).sort(porVencimento)
  const pagos = todos.filter((i) => i.paga).sort(porVencimento)
  const somar = (itens: ItemAPagar[]) => itens.reduce((soma, i) => soma + i.valor, 0)
  // Parcela paga com o cartão continua na lista ("paga com cartão"), mas não
  // soma no "já pago": a compra gerada no cartão já conta na fatura dele.
  const saiuDoBolso = pagos.filter(
    (i) => i.tipo !== 'parcela' || i.estado.status !== 'paga-via-cartao',
  )

  return {
    itens: [...abertos, ...pagos],
    faltaPagar: somar(abertos),
    jaPago: somar(saiuDoBolso),
    pagas: pagos.length,
    total: todos.length,
  }
}
