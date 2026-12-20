// Resumo do mês: saldo (caixa), gastos por categoria e por dono
// (competência), juros, contas críticas, atenção e histórico, com as visões
// Casal / pessoa / junto$. Ver "Saldo", "Resumo (tela inicial)" e "Visões
// por pessoa no Resumo" em docs/superpowers/specs/2026-12-11-contas-design.md.
//
// Caixa e juros são calculados por dono (e-mail do casal ou 'junto') e cada
// visão lê a sua parte; o casal é a soma de todas (mais o que não tem dono,
// ex.: fatura de cartão apagado). Assim Lucas + Yasmin + junto$ = Casal.

import { compararDatas, mesDe, somarMeses, ultimosMeses } from '@/shared/domain/contas/datas'
import { dasnPendentes } from '@/shared/domain/contas/empresa'
import { faturaDoMes, type FaturaDoMes } from '@/shared/domain/contas/faturas'
import {
  contasComDas,
  ocorrenciasDoMes,
  parcelasDaConta,
  recebimentosDoMes,
  type Parcela,
} from '@/shared/domain/contas/ocorrencias'
import { estadoDaParcela, jurosEDesconto } from '@/shared/domain/contas/pagamentos'
import { contasPorPessoa } from '@/shared/domain/contas/pessoas'
import type {
  Cartao,
  Centavos,
  Conta,
  DadosContas,
  Data,
  Mes,
  MovimentoDivida,
  Pagamento,
} from '@/shared/domain/contas/types'

/** 'casal', 'junto' ou o e-mail de uma pessoa do casal. */
export type Visao = string

export type Critica = {
  tipo: 'conta' | 'categoria'
  id: string
  valor: Centavos
  media: Centavos
  percentual: number
}

export type ItemAtencao = {
  tipo:
    | 'conta-vencida'
    | 'fatura-vencida'
    | 'fatura-a-vencer'
    | 'recebimento-atrasado'
    | 'devolucao-atrasada'
    | 'dasn-pendente'
  id: string
  valor: Centavos
  desde: Data
}

export type ResumoDoMes = {
  entrou: Centavos
  saiu: Centavos
  saldoMes: Centavos
  /** Só na visão casal (o dinheiro é um só). */
  saldoAcumulado?: Centavos
  quemGastou: Record<string, Centavos>
  porCategoria: { categoriaId: string; valor: Centavos }[]
  juros: { mes: Centavos; ano: Centavos }
  criticas: Critica[]
  atencao: ItemAtencao[]
  /** Os 6 meses terminando em `mes`, do mais antigo ao mais recente. */
  historico: { mes: Mes; saldoMes: Centavos }[]
}

const MESES_DO_HISTORICO = 6
const MESES_DA_MEDIA = 3
/** Categoria usada para abatimentos de dívida quando não há a fixa "Dívidas". */
const CATEGORIA_DIVIDAS_PADRAO = 'dividas'

function ativo(item: { apagadoEm?: string }): boolean {
  return !item.apagadoEm
}

function somar(valores: Iterable<Centavos>): Centavos {
  let soma = 0
  for (const v of valores) soma += v
  return soma
}

// Valores por dono (e-mail do casal ou 'junto').
type PorDono = Map<string, Centavos>

function acumular(porDono: PorDono, dono: string, valor: Centavos): void {
  porDono.set(dono, (porDono.get(dono) ?? 0) + valor)
}

// Parte de uma visão num valor separado por dono (o casal soma tudo, inclusive
// `semDono`).
function daVisao(porDono: PorDono, semDono: Centavos, visao: Visao): Centavos {
  return visao === 'casal' ? somar(porDono.values()) + semDono : (porDono.get(visao) ?? 0)
}

// Se um dono (de gasto, entrada, credor…) entra na visão.
function naVisao(dono: string, visao: Visao): boolean {
  return visao === 'casal' || dono === visao
}

// `pessoaId` de dívida/empréstimo que não é uma `Pessoa` de fora é um
// e-mail do casal: movimentos entre o casal não mexem no saldo.
function ehDoCasal(dados: DadosContas, pessoaId: string): boolean {
  return !dados.pessoas.some((p) => p.id === pessoaId)
}

function cartaoAtivo(dados: DadosContas, cartaoId: string): Cartao | undefined {
  return dados.cartoes.find((c) => c.id === cartaoId && ativo(c))
}

function chaveDoAlvo(alvo: Pagamento['alvo']): string {
  if (alvo.tipo === 'parcela') return `parcela|${alvo.contaId}|${alvo.indice}`
  if (alvo.tipo === 'fatura') return `fatura|${alvo.cartaoId}|${alvo.mes}`
  return `recebimento|${alvo.recebimentoId}|${alvo.mes}`
}

// Pagamentos valendo: um por alvo (o mais novo por `criadoEm`, como em
// `estadoDaParcela`/`faturaDoMes`), sem os apagados.
function pagamentosValendo(dados: DadosContas): Pagamento[] {
  const porAlvo = new Map<string, Pagamento>()
  for (const p of dados.pagamentos) {
    if (!ativo(p)) continue
    const chave = chaveDoAlvo(p.alvo)
    const atual = porAlvo.get(chave)
    if (!atual || p.criadoEm >= atual.criadoEm) porAlvo.set(chave, p)
  }
  return [...porAlvo.values()]
}

// Contexto calculado uma vez por resumo.
type Contexto = {
  dados: DadosContas
  hoje: Data
  contas: Map<string, Conta>
  pagamentos: Pagamento[]
  categoriasEmprestado: Set<string>
  categoriaDividas: string
}

function contexto(dados: DadosContas, hoje: Data): Contexto {
  const ativas = dados.categorias.filter(ativo)
  return {
    dados,
    hoje,
    contas: new Map(contasComDas(dados).map((c) => [c.id, c])),
    pagamentos: pagamentosValendo(dados),
    categoriasEmprestado: new Set(ativas.filter((c) => c.fixa === 'emprestado').map((c) => c.id)),
    categoriaDividas: ativas.find((c) => c.fixa === 'dividas')?.id ?? CATEGORIA_DIVIDAS_PADRAO,
  }
}

// Movimento de caixa do mês: data dentro de `mes` e não anterior a
// `config.dataInicio`.
function noCaixaDoMes(ctx: Contexto, data: Data, mes: Mes): boolean {
  return mesDe(data) === mes && compararDatas(data, ctx.dados.config.dataInicio) >= 0
}

// Empréstimo entre o casal: a compra é gasto de quem pegou emprestado.
function emprestadaNoCasal(ctx: Contexto, conta: Conta): boolean {
  return !!conta.emprestadoPara && ehDoCasal(ctx.dados, conta.emprestadoPara)
}

// Compra emprestada a alguém de fora: marcada "Emprestado para" uma `Pessoa`
// de fora, ou na categoria Emprestado (sem ser empréstimo entre o casal).
function emprestadaParaFora(ctx: Contexto, conta: Conta): boolean {
  if (emprestadaNoCasal(ctx, conta)) return false
  return !!conta.emprestadoPara || ctx.categoriasEmprestado.has(conta.categoriaId)
}

// De quem é o dinheiro que saiu por uma conta: empréstimo no casal → quem
// pegou emprestado; empréstimo para fora → quem emprestou (dono do cartão,
// senão dono da conta); senão o dono da conta.
function donoNoCaixa(ctx: Contexto, conta: Conta, cartao?: Cartao): string {
  if (emprestadaNoCasal(ctx, conta)) return conta.emprestadoPara as string
  if (emprestadaParaFora(ctx, conta)) return cartao?.dono ?? conta.dono
  return conta.dono
}

// De quem é o gasto na competência (quem gastou/categorias); empréstimo para
// fora não é gasto do casal (`undefined`).
function donoNaCompetencia(ctx: Contexto, conta: Conta): string | undefined {
  if (emprestadaParaFora(ctx, conta)) return undefined
  return emprestadaNoCasal(ctx, conta) ? (conta.emprestadoPara as string) : conta.dono
}

// Parte de cada dono nos itens da fatura (compras, estornos e ajuste).
function partesDaFatura(ctx: Contexto, cartao: Cartao, fatura: FaturaDoMes): PorDono {
  const partes: PorDono = new Map()
  for (const item of fatura.itens)
    acumular(partes, donoNoCaixa(ctx, item.conta, cartao), item.valor)
  return partes
}

// Quando as partes passam do que foi pago (compra lançada depois do
// pagamento), "o valor pago é a verdade": cada parte vira
// ⌊parte × pago / soma⌋ e os centavos que sobram vão, um a um, para as
// partes com maior resto (empate: dono em ordem alfabética).
function cortarAoPago(partes: PorDono, pago: Centavos): PorDono {
  const soma = somar(partes.values())
  if (soma <= pago) return partes
  const cortes = [...partes].map(([dono, parte]) => {
    const numerador = parte * pago
    const inteiro = Math.floor(numerador / soma)
    return { dono, inteiro, resto: numerador - inteiro * soma }
  })
  let sobra = pago - somar(cortes.map((c) => c.inteiro))
  const porResto = [...cortes].sort((a, b) => b.resto - a.resto || a.dono.localeCompare(b.dono))
  for (const corte of porResto) {
    if (sobra <= 0) break
    corte.inteiro += 1
    sobra -= 1
  }
  return new Map(cortes.map((c) => [c.dono, c.inteiro]))
}

// Parcela (fora de cartão) apontada por um pagamento, para saber o previsto.
function parcelaDoPagamento(ctx: Contexto, conta: Conta, indice: number): Parcela | undefined {
  const horizonte = somarMeses(mesDe(conta.data), indice)
  return parcelasDaConta(conta, ctx.dados, horizonte).find((p) => p.indice === indice)
}

// Abatimentos com pessoa de fora no caixa do mês (entre o casal não mexem no
// saldo).
function abatimentosComFora(ctx: Contexto, mes: Mes): MovimentoDivida[] {
  return ctx.dados.movimentosDivida.filter(
    (m) =>
      ativo(m) &&
      m.tipo === 'abatimento' &&
      noCaixaDoMes(ctx, m.data, mes) &&
      !ehDoCasal(ctx.dados, m.pessoaId),
  )
}

type Caixa = {
  entrou: PorDono
  saiu: PorDono
  /** Fatura paga de cartão apagado: só entra na visão casal. */
  saiuSemDono: Centavos
}

// Caixa do mês por dono: entra = entradas + devoluções recebidas (credor);
// sai = parcelas pagas fora de cartão (via cartão = 0) + faturas pagas,
// separadas pelos itens (cortadas ao valor pago; o que foi pago acima do
// total é do dono do cartão) + abatimentos de dívidas (credor) + dinheiro
// emprestado a alguém de fora (credor).
function caixaDoMes(ctx: Contexto, mes: Mes): Caixa {
  const { dados } = ctx
  const entrou: PorDono = new Map()
  const saiu: PorDono = new Map()
  let saiuSemDono = 0

  for (const e of dados.entradas) {
    if (ativo(e) && noCaixaDoMes(ctx, e.data, mes)) acumular(entrou, e.dono, e.valor)
  }
  for (const m of abatimentosComFora(ctx, mes)) {
    acumular(m.sentido === 'devem' ? entrou : saiu, m.credor, m.valor)
  }
  // Dinheiro que emprestamos a alguém de fora sai do caixa de quem emprestou
  // (a devolução entra de volta); "aumento de dívida" (`devemos`) não mexe.
  for (const m of dados.movimentosDivida) {
    if (!ativo(m) || m.tipo !== 'emprestimo' || m.sentido !== 'devem') continue
    if (!noCaixaDoMes(ctx, m.data, mes) || ehDoCasal(dados, m.pessoaId)) continue
    acumular(saiu, m.credor, m.valor)
  }

  for (const p of ctx.pagamentos) {
    if (!noCaixaDoMes(ctx, p.data, mes)) continue
    if (p.alvo.tipo === 'parcela') {
      const conta = ctx.contas.get(p.alvo.contaId)
      if (!conta || conta.cartaoId || p.viaCartaoContaId) continue
      acumular(saiu, donoNoCaixa(ctx, conta), p.valor)
    } else if (p.alvo.tipo === 'fatura') {
      const cartao = cartaoAtivo(dados, p.alvo.cartaoId)
      if (!cartao) {
        saiuSemDono += p.valor
        continue
      }
      const fatura = faturaDoMes(dados, cartao.id, p.alvo.mes, ctx.hoje)
      const partes = cortarAoPago(partesDaFatura(ctx, cartao, fatura), p.valor)
      for (const [dono, valor] of partes) acumular(saiu, dono, valor)
      acumular(saiu, cartao.dono, p.valor - somar(partes.values()))
    }
  }

  return { entrou, saiu, saiuSemDono }
}

function caixaDaVisao(ctx: Contexto, mes: Mes, visao: Visao): { entrou: Centavos; saiu: Centavos } {
  const caixa = caixaDoMes(ctx, mes)
  return {
    entrou: daVisao(caixa.entrou, 0, visao),
    saiu: daVisao(caixa.saiu, caixa.saiuSemDono, visao),
  }
}

function saldoDoMes(ctx: Contexto, mes: Mes, visao: Visao): Centavos {
  const { entrou, saiu } = caixaDaVisao(ctx, mes, visao)
  return entrou - saiu
}

function saldoAcumuladoNoContexto(ctx: Contexto, ateMes: Mes): Centavos {
  let saldo = ctx.dados.config.saldoInicial
  for (let m = mesDe(ctx.dados.config.dataInicio); m <= ateMes; m = somarMeses(m, 1)) {
    saldo += saldoDoMes(ctx, m, 'casal')
  }
  return saldo
}

// Saldo inicial + soma dos saldos do mês (visão casal) desde o mês do
// início do uso do app até `ateMes`.
export function saldoAcumulado(dados: DadosContas, ateMes: Mes): Centavos {
  // `hoje` só importa para o status das faturas, que o caixa não usa.
  return saldoAcumuladoNoContexto(contexto(dados, `${ateMes}-01`), ateMes)
}

// Gasto por competência: uma parcela, ajuste de fatura ou abatimento de
// dívida que cai no mês.
type Gasto = { contaId: string; dono: string; categoriaId: string; valor: Centavos }

// Gastos com competência em `mes` (mês de vencimento; no cartão, mês da
// fatura), inclusive a diferença do ajuste de fatura e os abatimentos de
// dívidas (categoria Dívidas, de quem deve); sem compras emprestadas para
// fora e sem a parcela original de "pagar com cartão" (o gasto conta na
// compra gerada no cartão).
function gastosDoMes(ctx: Contexto, mes: Mes, visao: Visao): Gasto[] {
  const pagasViaCartao = new Set(
    ctx.pagamentos
      .filter((p) => p.viaCartaoContaId && p.alvo.tipo === 'parcela')
      .map((p) => chaveDoAlvo(p.alvo)),
  )

  const gastos: Gasto[] = []
  const adicionar = (conta: Conta, contaId: string, valor: Centavos) => {
    const dono = donoNaCompetencia(ctx, conta)
    if (dono !== undefined) gastos.push({ contaId, dono, categoriaId: conta.categoriaId, valor })
  }

  for (const parcela of ocorrenciasDoMes(ctx.dados, mes)) {
    const conta = ctx.contas.get(parcela.contaId)
    if (!conta) continue
    const chave = chaveDoAlvo({ tipo: 'parcela', contaId: parcela.contaId, indice: parcela.indice })
    if (pagasViaCartao.has(chave)) continue
    adicionar(conta, conta.id, parcela.valor)
  }

  for (const cartao of ctx.dados.cartoes.filter(ativo)) {
    const fatura = faturaDoMes(ctx.dados, cartao.id, mes, ctx.hoje)
    for (const item of fatura.itens.filter((i) => i.tipoItem === 'ajuste')) {
      adicionar(item.conta, item.contaId, item.valor)
    }
  }

  for (const m of abatimentosComFora(ctx, mes)) {
    if (m.sentido !== 'devemos') continue
    gastos.push({
      contaId: m.id,
      dono: m.credor,
      categoriaId: ctx.categoriaDividas,
      valor: m.valor,
    })
  }

  return gastos.filter((g) => naVisao(g.dono, visao))
}

function somarPor(gastos: Gasto[], chave: (g: Gasto) => string): Map<string, Centavos> {
  const somas = new Map<string, Centavos>()
  for (const g of gastos) somas.set(chave(g), (somas.get(chave(g)) ?? 0) + g.valor)
  return somas
}

function porCategoriaDe(gastos: Gasto[]): { categoriaId: string; valor: Centavos }[] {
  return [...somarPor(gastos, (g) => g.categoriaId)]
    .map(([categoriaId, valor]) => ({ categoriaId, valor }))
    .sort((a, b) => b.valor - a.valor || a.categoriaId.localeCompare(b.categoriaId))
}

// Juros do mês por dono (pelo mês da data do pagamento): pago acima do
// previsto fora de cartão (inclui DAS) e juros marcados em "pagar com
// cartão", do dono da conta (mesma regra do caixa); juros das faturas pagas
// (pago acima do total + ajuste "Juros e encargos"), do dono do cartão.
function jurosDoMes(ctx: Contexto, mes: Mes, visao: Visao): Centavos {
  const juros: PorDono = new Map()
  for (const p of ctx.pagamentos) {
    if (!noCaixaDoMes(ctx, p.data, mes)) continue
    if (p.alvo.tipo === 'parcela') {
      const conta = ctx.contas.get(p.alvo.contaId)
      if (!conta || conta.cartaoId) continue
      if (p.viaCartaoContaId) {
        acumular(juros, donoNoCaixa(ctx, conta), p.jurosMarcados ?? 0)
        continue
      }
      const parcela = parcelaDoPagamento(ctx, conta, p.alvo.indice)
      if (parcela) {
        acumular(juros, donoNoCaixa(ctx, conta), jurosEDesconto(parcela.valor, p.valor).juros)
      }
    } else if (p.alvo.tipo === 'fatura') {
      const cartao = cartaoAtivo(ctx.dados, p.alvo.cartaoId)
      if (!cartao) continue
      acumular(juros, cartao.dono, faturaDoMes(ctx.dados, cartao.id, p.alvo.mes, ctx.hoje).juros)
    }
  }
  // Fatura de cartão apagado não tem como calcular juros: fica de fora.
  return daVisao(juros, 0, visao)
}

function jurosDoAno(ctx: Contexto, mes: Mes, visao: Visao): Centavos {
  let juros = 0
  for (let m = `${mes.slice(0, 4)}-01`; m <= mes; m = somarMeses(m, 1)) {
    juros += jurosDoMes(ctx, m, visao)
  }
  return juros
}

// Crítica quando o valor do mês passa de 20% acima da média dos meses
// anteriores (até 3) em que o item existiu; sem mês anterior, não compara.
function critica(
  tipo: Critica['tipo'],
  id: string,
  valor: Centavos,
  anteriores: Centavos[],
): Critica | undefined {
  const n = anteriores.length
  const soma = somar(anteriores)
  if (n === 0 || soma <= 0) return undefined
  // valor > 1,2 × (soma / n), em inteiros
  if (valor * n * 5 <= soma * 6) return undefined
  return {
    tipo,
    id,
    valor,
    media: Math.round(soma / n),
    percentual: Math.round(((valor * n - soma) / soma) * 100),
  }
}

function criticasDoMes(
  ctx: Contexto,
  mes: Mes,
  visao: Visao,
  gastosDoMesAtual: Gasto[],
): Critica[] {
  const anteriores = ultimosMeses(mes, MESES_DA_MEDIA).map((m) => gastosDoMes(ctx, m, visao))

  const recorrentes = (gastos: Gasto[]) =>
    somarPor(
      gastos.filter((g) => ctx.contas.get(g.contaId)?.tipo === 'assinatura'),
      (g) => g.contaId,
    )
  const categorias = (gastos: Gasto[]) => somarPor(gastos, (g) => g.categoriaId)

  const criticas: Critica[] = []
  for (const [tipo, agrupar] of [
    ['conta', recorrentes],
    ['categoria', categorias],
  ] as const) {
    const anterioresAgrupados = anteriores.map(agrupar)
    for (const [id, valor] of agrupar(gastosDoMesAtual)) {
      const valoresAnteriores = anterioresAgrupados.flatMap((g) =>
        g.has(id) ? [g.get(id) ?? 0] : [],
      )
      const c = critica(tipo, id, valor, valoresAnteriores)
      if (c) criticas.push(c)
    }
  }
  return criticas
}

function mesesEntre(de: Mes, ate: Mes): Mes[] {
  const meses: Mes[] = []
  for (let m = de; m <= ate; m = somarMeses(m, 1)) meses.push(m)
  return meses
}

// Itens de atenção até `hoje`: contas (fora de cartão) e faturas vencidas,
// faturas fechadas a vencer, recebimentos atrasados, devoluções atrasadas e
// DASN pendentes. Nada anterior a `config.dataInicio` fica atrasado.
function atencaoDoMes(ctx: Contexto, mes: Mes, visao: Visao): ItemAtencao[] {
  const { dados, hoje } = ctx
  const inicio = dados.config.dataInicio
  const mesInicio = mesDe(inicio)
  const mesHoje = mesDe(hoje)
  const desdeOInicio = (data: Data) => compararDatas(data, inicio) >= 0
  const vencidoDesdeOInicio = (vencimento: Data) =>
    compararDatas(vencimento, hoje) < 0 && desdeOInicio(vencimento)

  const contasVencidas: ItemAtencao[] = []
  for (const conta of ctx.contas.values()) {
    if (conta.cartaoId || !naVisao(donoNoCaixa(ctx, conta), visao)) continue
    for (const parcela of parcelasDaConta(conta, dados, mesHoje)) {
      if (parcela.cartaoId || parcela.anteriorAoInicio) continue
      if (!vencidoDesdeOInicio(parcela.vencimento)) continue
      if (estadoDaParcela(parcela, dados, hoje).status !== 'vencida') continue
      contasVencidas.push({
        tipo: 'conta-vencida',
        id: `${parcela.contaId}:${parcela.indice}`,
        valor: parcela.valor,
        desde: parcela.vencimento,
      })
    }
  }

  // Fatura fechada pode vencer no mês seguinte ao de hoje.
  const faturasVencidas: ItemAtencao[] = []
  const faturasAVencer: ItemAtencao[] = []
  for (const cartao of dados.cartoes.filter(ativo)) {
    for (const m of mesesEntre(mesInicio, somarMeses(mesHoje, 1))) {
      const fatura = faturaDoMes(dados, cartao.id, m, hoje)
      if (fatura.status !== 'vencida' && fatura.status !== 'fechada') continue
      if (!desdeOInicio(fatura.vencimento)) continue
      const valor = daVisao(partesDaFatura(ctx, cartao, fatura), 0, visao)
      if (valor <= 0) continue
      const item = { id: `${cartao.id}:${m}`, valor, desde: fatura.vencimento }
      if (fatura.status === 'vencida') faturasVencidas.push({ tipo: 'fatura-vencida', ...item })
      else faturasAVencer.push({ tipo: 'fatura-a-vencer', ...item })
    }
  }

  const recebimentosAtrasados: ItemAtencao[] = mesesEntre(mesInicio, mesHoje).flatMap((m) =>
    recebimentosDoMes(dados, m)
      .filter(
        (o) =>
          !o.entrada && vencidoDesdeOInicio(o.vencimento) && naVisao(o.recebimento.dono, visao),
      )
      .map((o) => ({
        tipo: 'recebimento-atrasado' as const,
        id: `${o.recebimento.id}:${m}`,
        valor: o.valor,
        desde: o.vencimento,
      })),
  )

  // Na visão Casal o acerto entre os dois não é atraso de ninguém (o casal não
  // deve a si mesmo); na visão de cada um ele aparece.
  const devolucoesAtrasadas: ItemAtencao[] = contasPorPessoa(dados, mes, hoje)
    .filter(
      (c) =>
        c.sentido === 'devem' &&
        c.atrasado > 0 &&
        naVisao(c.credor, visao) &&
        !(visao === 'casal' && ehDoCasal(dados, c.pessoaId)),
    )
    .map((c) => {
      const maisAntigo = c.itensComData.find(
        (i) => compararDatas(i.vencimento, hoje) < 0 && i.valor - i.pago > 0,
      )
      return {
        tipo: 'devolucao-atrasada' as const,
        id: `${c.pessoaId}:${c.credor}`,
        valor: c.atrasado,
        desde: maisAntigo?.vencimento ?? hoje,
      }
    })

  const dasn: ItemAtencao[] = dasnPendentes(dados, hoje)
    .filter(({ empresaId }) => {
      const empresa = dados.empresas.find((e) => e.id === empresaId)
      return !!empresa && naVisao(empresa.dono, visao)
    })
    .map(({ empresaId, ano }) => ({
      tipo: 'dasn-pendente' as const,
      id: `${empresaId}:${ano}`,
      valor: 0,
      desde: `${ano + 1}-01-01`,
    }))

  const porData = (a: ItemAtencao, b: ItemAtencao) => compararDatas(a.desde, b.desde)
  return [
    ...contasVencidas.sort(porData),
    ...faturasVencidas.sort(porData),
    ...faturasAVencer.sort(porData),
    ...recebimentosAtrasados.sort(porData),
    ...devolucoesAtrasadas.sort(porData),
    ...dasn,
  ]
}

// Parte da visão na fatura (a mesma conta da "Atenção": cada compra vai para
// quem gastou no caixa, com estornos e ajuste). Na visão Casal é a soma de
// todas as partes.
export function parteDaFaturaNaVisao(
  dados: DadosContas,
  cartao: Cartao,
  fatura: FaturaDoMes,
  visao: Visao,
  hoje: Data,
): Centavos {
  return daVisao(partesDaFatura(contexto(dados, hoje), cartao, fatura), 0, visao)
}

// Resumo do mês na visão escolhida ('casal', 'junto' ou e-mail de uma pessoa
// do casal). Saldo por caixa (mês do pagamento); categorias, quem gastou e
// críticas por competência (mês do vencimento/fatura).
export function resumoDoMes(dados: DadosContas, mes: Mes, visao: Visao, hoje: Data): ResumoDoMes {
  const ctx = contexto(dados, hoje)

  const { entrou, saiu } = caixaDaVisao(ctx, mes, visao)
  const gastos = gastosDoMes(ctx, mes, visao)

  return {
    entrou,
    saiu,
    saldoMes: entrou - saiu,
    ...(visao === 'casal' && { saldoAcumulado: saldoAcumuladoNoContexto(ctx, mes) }),
    quemGastou: Object.fromEntries(somarPor(gastos, (g) => g.dono)),
    porCategoria: porCategoriaDe(gastos),
    juros: { mes: jurosDoMes(ctx, mes, visao), ano: jurosDoAno(ctx, mes, visao) },
    criticas: criticasDoMes(ctx, mes, visao, gastos),
    atencao: atencaoDoMes(ctx, mes, visao),
    historico: [...ultimosMeses(mes, MESES_DO_HISTORICO - 1), mes].map((m) => ({
      mes: m,
      saldoMes: saldoDoMes(ctx, m, visao),
    })),
  }
}
