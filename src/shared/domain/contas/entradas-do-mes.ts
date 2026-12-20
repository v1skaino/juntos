// O que entra num mês (aba "Entradas" da tela Contas): "a receber" (os
// recebimentos fixos ainda não marcados e a parte do mês que as pessoas de
// fora devem devolver) e "recebido" (as entradas do mês, avulsas ou de
// recebimento fixo, e as devoluções recebidas), com quanto falta receber e
// quanto já entrou. Ver "Contas" em
// docs/superpowers/specs/2026-12-11-identidade-visual-design.md e "Entradas e
// recebimentos fixos" em docs/superpowers/specs/2026-12-11-contas-design.md.

import { compararDatas, mesDe } from '@/shared/domain/contas/datas'
import { naoVemNoMes, pausadoNoMes, recebimentosDoMes } from '@/shared/domain/contas/ocorrencias'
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

/** Uma dívida da pessoa com algo a devolver no mês. */
export type DividaAReceber = {
  conta: ContaPessoa
  /** Parte do mês + o atrasado de meses anteriores. */
  valor: Centavos
  atrasadoAnterior: Centavos
}

export type DevolucaoAReceber = ItemBase & {
  tipo: 'devolucao'
  /** Id da `Pessoa` de fora. */
  pessoaId: string
  atrasado: boolean
  /** Atrasado de meses anteriores somado em `valor` ("inclui R$ X atrasado"). */
  atrasadoAnterior: Centavos
  /** As dívidas dela com algo no mês (mais de uma = escolher qual). */
  contas: DividaAReceber[]
}

export type ItemAReceber = RecebimentoAReceber | DevolucaoAReceber

export type EntradaRecebida = ItemBase & {
  tipo: 'entrada'
  entrada: Entrada
  /** Entrou mesmo neste mês (`data` no mês); senão, marcou um recebimento deste mês e entrou noutro. */
  noMes: boolean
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
  /** Recebimentos fixos apagados "Só este mês" (não vêm neste mês). */
  naoVem: Recebimento[]
  faltaReceber: Centavos
  /** Só as entradas com data no mês, sem devoluções (o "Entrou" do Resumo as inclui). */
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

// Em aberto de um item com data.
function falta(i: { valor: Centavos; pago: Centavos }): Centavos {
  return Math.max(0, i.valor - i.pago)
}

// O que cada pessoa de fora deve devolver no mês (uma linha por pessoa,
// somando as dívidas dela): a parte do mês e, só no mês de hoje, o
// atrasado de meses anteriores (a devolução quita o atrasado primeiro).
// Nada vencido antes de `config.dataInicio` conta como atrasado.
function devolucoesAReceber(dados: DadosContas, mes: Mes, hoje: Data): DevolucaoAReceber[] {
  const deFora = new Set(dados.pessoas.filter(ativo).map((p) => p.id))
  const somaAtrasoAnterior = mes === mesDe(hoje)
  const vencido = (d: Data) =>
    compararDatas(d, hoje) < 0 && compararDatas(d, dados.config.dataInicio) >= 0
  const porPessoa = new Map<string, DividaAReceber[]>()
  for (const conta of contasPorPessoa(dados, mes, hoje)) {
    if (conta.sentido !== 'devem' || !deFora.has(conta.pessoaId)) continue
    const atrasadoAnterior = somaAtrasoAnterior
      ? conta.itensComData
          .filter((i) => i.mesCompetencia < mes && vencido(i.vencimento))
          .reduce((soma, i) => soma + falta(i), 0)
      : 0
    const valor = conta.esteMes + atrasadoAnterior
    if (valor <= 0) continue
    porPessoa.set(conta.pessoaId, [
      ...(porPessoa.get(conta.pessoaId) ?? []),
      { conta, valor, atrasadoAnterior },
    ])
  }

  return [...porPessoa].map(([pessoaId, contas]) => {
    const abertos = contas
      .flatMap((c) => c.conta.itensComData)
      .filter((i) => i.mesCompetencia === mes && falta(i) > 0)
      .sort((a, b) => compararDatas(a.vencimento, b.vencimento))
    const atrasadoAnterior = contas.reduce((soma, c) => soma + c.atrasadoAnterior, 0)
    return {
      tipo: 'devolucao' as const,
      chave: `devolucao:${pessoaId}`,
      data: abertos[0]?.vencimento ?? `${mes}-01`,
      valor: contas.reduce((soma, c) => soma + c.valor, 0),
      pessoaId,
      atrasado: atrasadoAnterior > 0 || abertos.some((i) => vencido(i.vencimento)),
      atrasadoAnterior,
      contas,
    }
  })
}

// Entradas e recebimentos do mês. Recebido = entradas com data no mês (ou que
// marcaram um recebimento fixo deste mês, mesmo recebido noutro) e
// devoluções de pessoas de fora com data no mês (entre o casal o acerto não
// mexe no saldo, então não aparece aqui). "Já recebido" = só as entradas com
// data no mês (desde o início), sem devoluções. Difere de propósito do
// "Entrou" do Resumo, que inclui as devoluções (elas entram no saldo); a aba
// mostra as devoluções num grupo próprio, abaixo das entradas.
export function entradasDoMes(dados: DadosContas, mes: Mes, hoje: Data): EntradasDoMes {
  const recebimentos: RecebimentoAReceber[] = recebimentosDoMes(dados, mes)
    .filter((o) => !o.entrada)
    .map((o) => ({
      tipo: 'recebimento',
      chave: `recebimento:${o.recebimento.id}`,
      data: o.vencimento,
      valor: o.valor,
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
      noMes: mesDe(e.data) === mes,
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

  const valeriaNoMes = (r: Recebimento) =>
    ativo(r) && r.desdeMes <= mes && (r.encerradoDesde === undefined || mes < r.encerradoDesde)
  const pausados = dados.recebimentos.filter((r) => valeriaNoMes(r) && pausadoNoMes(r, mes))
  const naoVem = dados.recebimentos.filter(
    (r) => valeriaNoMes(r) && !pausadoNoMes(r, mes) && naoVemNoMes(r, mes),
  )

  return {
    aReceber,
    recebido,
    pausados,
    naoVem,
    faltaReceber: somar(aReceber),
    jaRecebido: somar(
      entradas.filter((e) => e.noMes && compararDatas(e.data, dados.config.dataInicio) >= 0),
    ),
  }
}
