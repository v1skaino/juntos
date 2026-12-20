// O que entra num mês (aba "Entradas" da tela Contas): "a receber" (os
// recebimentos fixos ainda não marcados e a parte do mês que as pessoas de
// fora devem devolver) e "recebido" (as entradas do mês, avulsas ou de
// recebimento fixo, e as devoluções recebidas), com quanto falta receber e
// quanto já entrou. Ver "Contas" em
// docs/superpowers/specs/2026-12-11-identidade-visual-design.md e "Entradas e
// recebimentos fixos" em docs/superpowers/specs/2026-12-11-contas-design.md.

import { compararDatas, mesDe } from '@/shared/domain/contas/datas'
import { pausadoNoMes, recebimentosDoMes } from '@/shared/domain/contas/ocorrencias'
import { contasPorPessoa, type ContaPessoa } from '@/shared/domain/contas/pessoas'
import type {
  Centavos,
  DadosContas,
  Data,
  Entrada,
  Mes,
  MovimentoDivida,
  Recebimento,
} from '@/shared/domain/contas/types'

type ItemBase = {
  /** Chave única do item na lista. */
  chave: string
  /** A receber: o vencimento. Recebido: a data em que entrou. */
  data: Data
  valor: Centavos
}

export type RecebimentoAReceber = ItemBase & {
  tipo: 'recebimento'
  recebimento: Recebimento
  /** Passou do dia sem receber. */
  atrasado: boolean
}

export type DevolucaoAReceber = ItemBase & {
  tipo: 'devolucao'
  /** Id da `Pessoa` de fora. */
  pessoaId: string
  atrasado: boolean
  /** As contas dela com parte em aberto no mês (mais de uma = escolher qual). */
  contas: ContaPessoa[]
}

export type ItemAReceber = RecebimentoAReceber | DevolucaoAReceber

export type EntradaRecebida = ItemBase & {
  tipo: 'entrada'
  entrada: Entrada
  /** Ligada a uma empresa (conta como nota, com ou sem número). */
  comNota: boolean
}

export type DevolucaoRecebida = ItemBase & {
  tipo: 'devolucao'
  movimento: MovimentoDivida
}

export type ItemRecebido = EntradaRecebida | DevolucaoRecebida

export type EntradasDoMes = {
  /** Por vencimento. */
  aReceber: ItemAReceber[]
  /** Por data. */
  recebido: ItemRecebido[]
  /** Recebimentos fixos que valeriam no mês mas estão pausados. */
  pausados: Recebimento[]
  faltaReceber: Centavos
  jaRecebido: Centavos
}

function ativo(item: { apagadoEm?: string }): boolean {
  return !item.apagadoEm
}

function porData(a: ItemBase, b: ItemBase): number {
  return compararDatas(a.data, b.data) || a.chave.localeCompare(b.chave)
}

function somar(itens: ItemBase[]): Centavos {
  return itens.reduce((soma, i) => soma + i.valor, 0)
}

// Parte do mês que cada pessoa de fora deve devolver (uma linha por pessoa,
// somando as contas dela com algo em aberto no mês).
function devolucoesAReceber(dados: DadosContas, mes: Mes, hoje: Data): DevolucaoAReceber[] {
  const deFora = new Set(dados.pessoas.filter(ativo).map((p) => p.id))
  const porPessoa = new Map<string, ContaPessoa[]>()
  for (const conta of contasPorPessoa(dados, mes, hoje)) {
    if (conta.sentido !== 'devem' || conta.esteMes <= 0 || !deFora.has(conta.pessoaId)) continue
    porPessoa.set(conta.pessoaId, [...(porPessoa.get(conta.pessoaId) ?? []), conta])
  }

  return [...porPessoa].map(([pessoaId, contas]) => {
    const abertos = contas
      .flatMap((c) => c.itensComData)
      .filter((i) => i.mesCompetencia === mes && i.valor - i.pago > 0)
      .sort((a, b) => compararDatas(a.vencimento, b.vencimento))
    return {
      tipo: 'devolucao' as const,
      chave: `devolucao:${pessoaId}`,
      data: abertos[0]?.vencimento ?? `${mes}-01`,
      valor: contas.reduce((soma, c) => soma + c.esteMes, 0),
      pessoaId,
      atrasado: abertos.some((i) => compararDatas(i.vencimento, hoje) < 0),
      contas,
    }
  })
}

// Entradas e recebimentos do mês. Recebido = entradas com data no mês (ou que
// marcaram um recebimento fixo deste mês, mesmo recebido noutro) e
// devoluções de pessoas de fora com data no mês (entre o casal o acerto não
// mexe no saldo, então não aparece aqui).
export function entradasDoMes(dados: DadosContas, mes: Mes, hoje: Data): EntradasDoMes {
  const recebimentos: RecebimentoAReceber[] = recebimentosDoMes(dados, mes)
    .filter((o) => !o.entrada)
    .map((o) => ({
      tipo: 'recebimento',
      chave: `recebimento:${o.recebimento.id}`,
      data: o.vencimento,
      valor: o.recebimento.valor,
      recebimento: o.recebimento,
      atrasado:
        compararDatas(o.vencimento, hoje) < 0 &&
        compararDatas(o.vencimento, dados.config.dataInicio) >= 0,
    }))

  const aReceber = [...recebimentos, ...devolucoesAReceber(dados, mes, hoje)].sort(porData)

  const deFora = new Set(dados.pessoas.map((p) => p.id))
  const entradas: EntradaRecebida[] = dados.entradas
    .filter((e) => ativo(e) && (mesDe(e.data) === mes || e.mesRecebimento === mes))
    .map((e) => ({
      tipo: 'entrada',
      chave: `entrada:${e.id}`,
      data: e.data,
      valor: e.valor,
      entrada: e,
      comNota: !!e.empresaId,
    }))
  const devolucoes: DevolucaoRecebida[] = dados.movimentosDivida
    .filter(
      (m) =>
        ativo(m) &&
        m.tipo === 'abatimento' &&
        m.sentido === 'devem' &&
        deFora.has(m.pessoaId) &&
        mesDe(m.data) === mes,
    )
    .map((m) => ({
      tipo: 'devolucao',
      chave: `devolvido:${m.id}`,
      data: m.data,
      valor: m.valor,
      movimento: m,
    }))
  const recebido = [...entradas, ...devolucoes].sort(porData)

  const pausados = dados.recebimentos.filter(
    (r) =>
      ativo(r) &&
      r.desdeMes <= mes &&
      (r.encerradoDesde === undefined || mes < r.encerradoDesde) &&
      pausadoNoMes(r, mes),
  )

  return {
    aReceber,
    recebido,
    pausados,
    faltaReceber: somar(aReceber),
    jaRecebido: somar(recebido),
  }
}
