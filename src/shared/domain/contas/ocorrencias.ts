// Ocorrências das regras: parcelas de contas (à vista, parceladas,
// assinaturas), DAS das empresas e recebimentos fixos. Ver "Contas (gastos)",
// "Entradas e recebimentos fixos" e "Empresas, notas e impostos" em
// docs/superpowers/specs/2026-12-11-contas-design.md.

import { compararDatas, diaAjustado, mesDe, somarMeses } from '@/shared/domain/contas/datas'
import { dividirEmParcelas } from '@/shared/domain/contas/dinheiro'
import {
  datasDaFatura,
  faturaDaCompra,
  faturaSeguinte,
} from '@/shared/domain/contas/fatura-calendario'
import type {
  Cartao,
  Categoria,
  Centavos,
  Conta,
  DadosContas,
  Data,
  Empresa,
  Entrada,
  ExcecaoParcela,
  Mes,
  Recebimento,
} from '@/shared/domain/contas/types'

export type Parcela = {
  contaId: string
  /** 1..n */
  indice: number
  /** `null` = assinatura (sem fim). */
  total: number | null
  valor: Centavos
  vencimento: Data
  mesCompetencia: Mes
  cartaoId?: string
  mesFatura?: Mes
  /** Já paga antes do app (`jaPagas`) ou vencida antes de `config.dataInicio`. */
  anteriorAoInicio: boolean
}

export type OcorrenciaRecebimento = {
  recebimento: Recebimento
  vencimento: Data
  entrada?: Entrada
}

/** Prefixo do id da assinatura virtual do DAS de cada empresa. */
export const PREFIXO_DAS = 'das:'

function ativo(item: { apagadoEm?: string }): boolean {
  return !item.apagadoEm
}

function dataNoMes(mes: Mes, dia: number): Data {
  const [ano, mes1a12] = mes.split('-').map(Number)
  return diaAjustado(ano, mes1a12, dia)
}

function menorMes(a: Mes | undefined, b: Mes): Mes {
  return a !== undefined && a < b ? a : b
}

// Cartão (não apagado) usado pela conta, se houver.
export function cartaoDaConta(conta: Conta, dados: DadosContas): Cartao | undefined {
  if (!conta.cartaoId) return undefined
  return dados.cartoes.find((c) => c.id === conta.cartaoId && ativo(c))
}

// Posição de uma parcela na série da regra, antes de qualquer exceção.
type PosicaoBase = { vencimento: Data; mesCompetencia: Mes; mesFatura?: Mes }

// Calcula onde cai a parcela `indice` (1-based) da regra, sem exceções: no
// cartão, na fatura `indice − 1` ciclos depois da fatura da compra; sem
// cartão, no dia da série (`conta.dia`, ou o dia de `conta.data`),
// `indice − 1` meses depois do mês de `conta.data` (ajustado ao fim do mês).
export function posicaoDaParcela(
  conta: Conta,
  cartao: Cartao | undefined,
  indice: number,
): PosicaoBase {
  if (cartao) {
    const primeira = faturaDaCompra(conta.data, cartao).mes
    const mesFatura = faturaSeguinte(primeira, indice - 1)
    return {
      vencimento: datasDaFatura(mesFatura, cartao).vencimento,
      mesCompetencia: mesFatura,
      mesFatura,
    }
  }
  const vencimento = dataNoMes(somarMeses(mesDe(conta.data), indice - 1), diaDaSerie(conta))
  return { vencimento, mesCompetencia: mesDe(vencimento) }
}

// Dia do vencimento de uma série sem cartão.
export function diaDaSerie(conta: Conta): number {
  return conta.dia ?? Number(conta.data.slice(8, 10))
}

// Valores de cada parcela de uma conta com número fixo de parcelas.
export function valoresDaConta(conta: Conta): Centavos[] {
  const quantidade = conta.tipo === 'avista' ? 1 : Math.max(1, conta.parcelas)
  if (conta.valoresParcelas && conta.valoresParcelas.length === quantidade) {
    return conta.valoresParcelas
  }
  return dividirEmParcelas(conta.valorTotal, quantidade)
}

// Exceções ativas da parcela, mescladas na ordem em que foram criadas.
export function excecaoDaParcela(
  excecoes: ExcecaoParcela[],
  contaId: string,
  indice: number,
): Omit<ExcecaoParcela, 'id' | 'criadoEm' | 'criadoPor' | 'contaId' | 'indice'> | undefined {
  const daParcela = excecoes
    .filter((e) => ativo(e) && e.contaId === contaId && e.indice === indice)
    .sort((a, b) => compararDatas(a.criadoEm, b.criadoEm))
  if (daParcela.length === 0) return undefined
  return daParcela.reduce<Partial<ExcecaoParcela>>((acc, e) => {
    const { valor, vencimento, mesFatura, removida } = e
    return {
      ...acc,
      ...(valor !== undefined && { valor }),
      ...(vencimento !== undefined && { vencimento }),
      ...(mesFatura !== undefined && { mesFatura }),
      ...(removida !== undefined && { removida }),
    }
  }, {})
}

// Todas as parcelas da regra. Parceladas/à vista geram as `n` parcelas
// (cortadas no `ateMes` da regra, se houver); assinaturas geram um mês por
// vez até o menor entre o `ateMes` da regra e o parâmetro `ateMes`.
// Exceções (valor, vencimento, fatura, removida) são aplicadas.
export function parcelasDaConta(conta: Conta, dados: DadosContas, ateMes: Mes): Parcela[] {
  if (!ativo(conta)) return []

  const cartao = cartaoDaConta(conta, dados)
  const assinatura = conta.tipo === 'assinatura'
  const valores = assinatura ? [] : valoresDaConta(conta)
  const total = assinatura ? null : valores.length
  const limite = assinatura ? menorMes(conta.ateMes, ateMes) : conta.ateMes
  const empresaDoDas = conta.id.startsWith(PREFIXO_DAS)
    ? dados.empresas.find((e) => PREFIXO_DAS + e.id === conta.id)
    : undefined

  const parcelas: Parcela[] = []
  for (let indice = 1; total === null || indice <= total; indice++) {
    const base = posicaoDaParcela(conta, cartao, indice)
    if (limite !== undefined && base.mesCompetencia > limite) break

    const excecao = excecaoDaParcela(dados.excecoes, conta.id, indice)
    if (excecao?.removida) continue

    let { vencimento, mesCompetencia, mesFatura } = base
    if (cartao && excecao?.mesFatura) {
      mesFatura = excecao.mesFatura
      mesCompetencia = mesFatura
      vencimento = datasDaFatura(mesFatura, cartao).vencimento
    }
    if (excecao?.vencimento) {
      vencimento = excecao.vencimento
      if (!cartao) mesCompetencia = mesDe(vencimento)
    }

    parcelas.push({
      contaId: conta.id,
      indice,
      total,
      valor:
        excecao?.valor ??
        (empresaDoDas
          ? valorDoDas(empresaDoDas, base.mesCompetencia)
          : assinatura
            ? conta.valorTotal
            : valores[indice - 1]),
      vencimento,
      mesCompetencia,
      ...(cartao && { cartaoId: cartao.id, mesFatura }),
      anteriorAoInicio:
        indice <= conta.jaPagas || compararDatas(vencimento, dados.config.dataInicio) < 0,
    })
  }
  return parcelas
}

// Valor do DAS no mês: a última mudança do histórico com `desdeMes` ≤ mês,
// senão `dasValor`.
export function valorDoDas(empresa: Empresa, mes: Mes): Centavos {
  const vigentes = (empresa.historicoDas ?? [])
    .filter((h) => h.desdeMes <= mes)
    .sort((a, b) => (a.desdeMes < b.desdeMes ? -1 : a.desdeMes > b.desdeMes ? 1 : 0))
  return vigentes.length > 0 ? vigentes[vigentes.length - 1].valor : empresa.dasValor
}

// Assinatura virtual do DAS da empresa: categoria fixa "impostos", dono =
// dono da empresa, a partir de `dasDesde` no dia `dasDia` (ajustado).
export function contaDoDas(empresa: Empresa, categorias: Categoria[]): Conta {
  const impostos = categorias.find((c) => c.fixa === 'impostos' && ativo(c))
  return {
    id: PREFIXO_DAS + empresa.id,
    criadoEm: empresa.criadoEm,
    criadoPor: empresa.criadoPor,
    ...(empresa.apagadoEm && { apagadoEm: empresa.apagadoEm }),
    descricao: `DAS ${empresa.nome}`,
    tipo: 'assinatura',
    valorTotal: empresa.dasValor,
    parcelas: 1,
    jaPagas: 0,
    data: dataNoMes(empresa.dasDesde, empresa.dasDia),
    dia: empresa.dasDia,
    dono: empresa.dono,
    categoriaId: impostos?.id ?? 'impostos',
    empresaId: empresa.id,
  }
}

// Contas cadastradas mais o DAS de cada empresa, sem as apagadas.
export function contasComDas(dados: DadosContas): Conta[] {
  return [
    ...dados.contas,
    ...dados.empresas.filter(ativo).map((e) => contaDoDas(e, dados.categorias)),
  ].filter(ativo)
}

// Parcelas de todas as contas (inclusive DAS) com competência em `mes`.
export function ocorrenciasDoMes(dados: DadosContas, mes: Mes): Parcela[] {
  return contasComDas(dados).flatMap((conta) =>
    parcelasDaConta(conta, dados, mes).filter((p) => p.mesCompetencia === mes),
  )
}

type Pausa = { desde: Mes; ate?: Mes }

// Todas as pausas do recebimento (`pausadoDesde` legado vira uma pausa sem
// fim).
function pausasDo(r: Recebimento): Pausa[] {
  return [...(r.pausas ?? []), ...(r.pausadoDesde !== undefined ? [{ desde: r.pausadoDesde }] : [])]
}

function pausaCobre(p: Pausa, mes: Mes): boolean {
  return p.desde <= mes && (p.ate === undefined || mes < p.ate)
}

// Se o recebimento está pausado em `mes` (`pausadoDesde` legado conta como
// pausa sem fim).
export function pausadoNoMes(r: Recebimento, mes: Mes): boolean {
  return pausasDo(r).some((p) => pausaCobre(p, mes))
}

// O recebimento pausado a partir de `mes` (sem fim, até "Retomar"). Já
// pausado nesse mês: volta igual.
export function pausarRecebimento(r: Recebimento, mes: Mes): Recebimento {
  if (pausadoNoMes(r, mes)) return r
  return { ...r, pausas: [...(r.pausas ?? []), { desde: mes }] }
}

// O recebimento de volta a partir de `mes`: a pausa que cobre `mes` termina
// nele (ou some, se começava nele ou depois). O `pausadoDesde` legado vira
// uma pausa em `pausas`. Sem pausa em `mes`: volta igual.
export function retomarRecebimento(r: Recebimento, mes: Mes): Recebimento {
  if (!pausadoNoMes(r, mes)) return r
  const pausas = pausasDo(r).flatMap((p): Pausa[] => {
    if (!pausaCobre(p, mes)) return [p]
    return p.desde >= mes ? [] : [{ desde: p.desde, ate: mes }]
  })
  const retomado: Recebimento = { ...r, pausas }
  delete retomado.pausadoDesde
  if (pausas.length === 0) delete retomado.pausas
  return retomado
}

// Recebimentos fixos esperados em `mes`: a partir de `desdeMes`, fora das
// pausas e antes de `encerradoDesde`; junto, a entrada que o marcou como
// recebido naquele mês, se houver.
export function recebimentosDoMes(dados: DadosContas, mes: Mes): OcorrenciaRecebimento[] {
  return dados.recebimentos
    .filter(
      (r) =>
        ativo(r) &&
        r.desdeMes <= mes &&
        !pausadoNoMes(r, mes) &&
        (r.encerradoDesde === undefined || mes < r.encerradoDesde),
    )
    .map((recebimento) => {
      const entrada = dados.entradas.find(
        (e) => ativo(e) && e.recebimentoId === recebimento.id && e.mesRecebimento === mes,
      )
      return {
        recebimento,
        vencimento: dataNoMes(mes, recebimento.dia),
        ...(entrada && { entrada }),
      }
    })
}
