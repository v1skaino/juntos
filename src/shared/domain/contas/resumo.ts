// Resumo do mês: saldo (caixa), gastos por categoria e por dono
// (competência), juros, contas críticas, atenção e histórico, com as visões
// Casal / pessoa / junto$. Ver "Saldo", "Resumo (tela inicial)" e "Visões
// por pessoa no Resumo" em docs/superpowers/specs/2026-12-11-contas-design.md.

import { compararDatas, mesDe, somarMeses, ultimosMeses } from '@/shared/domain/contas/datas'
import { dasnPendentes } from '@/shared/domain/contas/empresa'
import { faturaDoMes } from '@/shared/domain/contas/faturas'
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

function ativo(item: { apagadoEm?: string }): boolean {
  return !item.apagadoEm
}

function somar(valores: Centavos[]): Centavos {
  return valores.reduce((soma, v) => soma + v, 0)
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
}

function contexto(dados: DadosContas, hoje: Data): Contexto {
  return {
    dados,
    hoje,
    contas: new Map(contasComDas(dados).map((c) => [c.id, c])),
    pagamentos: pagamentosValendo(dados),
    categoriasEmprestado: new Set(
      dados.categorias.filter((c) => ativo(c) && c.fixa === 'emprestado').map((c) => c.id),
    ),
  }
}

// Compra emprestada a alguém de fora: categoria Emprestado, ou marcada
// "Emprestado para" uma `Pessoa` de fora. Empréstimo entre o casal continua
// sendo gasto de quem foi marcado.
function ehEmprestada(ctx: Contexto, conta: Conta): boolean {
  if (ctx.categoriasEmprestado.has(conta.categoriaId)) return true
  return !!conta.emprestadoPara && !ehDoCasal(ctx.dados, conta.emprestadoPara)
}

// Parcela (fora de cartão) apontada por um pagamento, para saber o previsto.
function parcelaDoPagamento(ctx: Contexto, conta: Conta, indice: number): Parcela | undefined {
  const horizonte = somarMeses(mesDe(conta.data), indice)
  return parcelasDaConta(conta, ctx.dados, horizonte).find((p) => p.indice === indice)
}

// Movimentos de dívida que mexem no saldo: abatimentos com pessoa de fora.
function abatimentosComFora(ctx: Contexto, mes: Mes): MovimentoDivida[] {
  return ctx.dados.movimentosDivida.filter(
    (m) =>
      ativo(m) &&
      m.tipo === 'abatimento' &&
      mesDe(m.data) === mes &&
      !ehDoCasal(ctx.dados, m.pessoaId),
  )
}

// Caixa do mês: o que entrou (entradas + devoluções recebidas) e o que saiu
// (parcelas pagas fora de cartão + faturas pagas + abatimentos de dívidas),
// pelo mês da data de cada movimento. Na visão de pessoa/junto, só o que é
// daquele dono; das faturas, só a parte dos itens daquele dono (`porDono`)
// e, para o dono do cartão, o que foi pago acima do total.
function caixaDoMes(ctx: Contexto, mes: Mes, visao: Visao): { entrou: Centavos; saiu: Centavos } {
  const { dados } = ctx

  const entradas = somar(
    dados.entradas
      .filter((e) => ativo(e) && mesDe(e.data) === mes && naVisao(e.dono, visao))
      .map((e) => e.valor),
  )
  const abatimentos = abatimentosComFora(ctx, mes).filter((m) => naVisao(m.credor, visao))
  const devolucoes = somar(abatimentos.filter((m) => m.sentido === 'devem').map((m) => m.valor))
  const pagosDeDividas = somar(
    abatimentos.filter((m) => m.sentido === 'devemos').map((m) => m.valor),
  )

  let pagos = 0
  for (const p of ctx.pagamentos) {
    if (mesDe(p.data) !== mes) continue
    if (p.alvo.tipo === 'parcela') {
      const conta = ctx.contas.get(p.alvo.contaId)
      if (!conta || conta.cartaoId) continue
      if (visao !== 'casal' && (conta.dono !== visao || conta.emprestadoPara)) continue
      // pago via cartão tem valor 0: o dinheiro sai quando as faturas são pagas
      pagos += p.viaCartaoContaId ? 0 : p.valor
    } else if (p.alvo.tipo === 'fatura') {
      if (visao === 'casal') {
        pagos += p.valor
        continue
      }
      const cartao = cartaoAtivo(dados, p.alvo.cartaoId)
      if (!cartao) continue
      const fatura = faturaDoMes(dados, cartao.id, p.alvo.mes, ctx.hoje)
      pagos += fatura.porDono[visao] ?? 0
      if (cartao.dono === visao) pagos += Math.max(0, p.valor - fatura.total)
    }
  }

  return { entrou: entradas + devolucoes, saiu: pagos + pagosDeDividas }
}

function saldoDoMes(ctx: Contexto, mes: Mes, visao: Visao): Centavos {
  const { entrou, saiu } = caixaDoMes(ctx, mes, visao)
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
  // `hoje` só importa para o status das faturas, que a visão casal não usa.
  return saldoAcumuladoNoContexto(contexto(dados, `${ateMes}-01`), ateMes)
}

// Gasto por competência: uma parcela (ou ajuste de fatura) que vence no mês.
type Gasto = { contaId: string; dono: string; categoriaId: string; valor: Centavos }

// Gastos com competência em `mes` (mês de vencimento; no cartão, mês da
// fatura), inclusive a diferença do ajuste de fatura; sem compras
// emprestadas e sem a parcela original de "pagar com cartão" (o gasto conta
// na compra gerada no cartão).
function gastosDoMes(ctx: Contexto, mes: Mes, visao: Visao): Gasto[] {
  const pagasViaCartao = new Set(
    ctx.pagamentos
      .filter((p) => p.viaCartaoContaId && p.alvo.tipo === 'parcela')
      .map((p) => chaveDoAlvo(p.alvo)),
  )

  const gastos: Gasto[] = []
  for (const parcela of ocorrenciasDoMes(ctx.dados, mes)) {
    const conta = ctx.contas.get(parcela.contaId)
    if (!conta || ehEmprestada(ctx, conta)) continue
    const chave = chaveDoAlvo({ tipo: 'parcela', contaId: parcela.contaId, indice: parcela.indice })
    if (pagasViaCartao.has(chave)) continue
    gastos.push({
      contaId: conta.id,
      dono: conta.dono,
      categoriaId: conta.categoriaId,
      valor: parcela.valor,
    })
  }

  for (const cartao of ctx.dados.cartoes.filter(ativo)) {
    const fatura = faturaDoMes(ctx.dados, cartao.id, mes, ctx.hoje)
    for (const item of fatura.itens.filter((i) => i.tipoItem === 'ajuste')) {
      gastos.push({
        contaId: item.contaId,
        dono: item.conta.dono,
        categoriaId: item.conta.categoriaId,
        valor: item.valor,
      })
    }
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

// Juros do mês (pelo mês da data do pagamento): pago acima do previsto fora
// de cartão (inclui DAS), juros das faturas pagas (pago acima do total +
// ajuste "Juros e encargos") e juros marcados em "pagar com cartão".
function jurosDoMes(ctx: Contexto, mes: Mes, visao: Visao): Centavos {
  let juros = 0
  for (const p of ctx.pagamentos) {
    if (mesDe(p.data) !== mes) continue
    if (p.alvo.tipo === 'parcela') {
      const conta = ctx.contas.get(p.alvo.contaId)
      if (!conta || conta.cartaoId || !naVisao(conta.dono, visao)) continue
      if (p.viaCartaoContaId) {
        juros += p.jurosMarcados ?? 0
        continue
      }
      const parcela = parcelaDoPagamento(ctx, conta, p.alvo.indice)
      if (parcela) juros += jurosEDesconto(parcela.valor, p.valor).juros
    } else if (p.alvo.tipo === 'fatura') {
      const cartao = cartaoAtivo(ctx.dados, p.alvo.cartaoId)
      if (!cartao || !naVisao(cartao.dono, visao)) continue
      juros += faturaDoMes(ctx.dados, cartao.id, p.alvo.mes, ctx.hoje).juros
    }
  }
  return juros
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

function mesesDesdeOInicio(dados: DadosContas, ateMes: Mes): Mes[] {
  const meses: Mes[] = []
  for (let m = mesDe(dados.config.dataInicio); m <= ateMes; m = somarMeses(m, 1)) meses.push(m)
  return meses
}

// Itens de atenção até `hoje`: contas (fora de cartão) e faturas vencidas,
// recebimentos atrasados, devoluções atrasadas e DASN pendentes. Nada
// anterior a `config.dataInicio` fica atrasado.
function atencaoDoMes(ctx: Contexto, mes: Mes, visao: Visao): ItemAtencao[] {
  const { dados, hoje } = ctx
  const inicio = dados.config.dataInicio
  const mesHoje = mesDe(hoje)
  const vencidoDesdeOInicio = (vencimento: Data) =>
    compararDatas(vencimento, hoje) < 0 && compararDatas(vencimento, inicio) >= 0

  const contasVencidas: ItemAtencao[] = []
  for (const conta of ctx.contas.values()) {
    if (conta.cartaoId || !naVisao(conta.dono, visao)) continue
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

  const faturasVencidas: ItemAtencao[] = []
  for (const cartao of dados.cartoes.filter(ativo)) {
    for (const m of mesesDesdeOInicio(dados, mesHoje)) {
      const fatura = faturaDoMes(dados, cartao.id, m, hoje)
      if (fatura.status !== 'vencida' || !vencidoDesdeOInicio(fatura.vencimento)) continue
      const valor = visao === 'casal' ? fatura.total : (fatura.porDono[visao] ?? 0)
      if (valor <= 0) continue
      faturasVencidas.push({
        tipo: 'fatura-vencida',
        id: `${cartao.id}:${m}`,
        valor,
        desde: fatura.vencimento,
      })
    }
  }

  const recebimentosAtrasados: ItemAtencao[] = mesesDesdeOInicio(dados, mesHoje).flatMap((m) =>
    recebimentosDoMes(dados, m)
      .filter(
        (o) =>
          !o.entrada && vencidoDesdeOInicio(o.vencimento) && naVisao(o.recebimento.dono, visao),
      )
      .map((o) => ({
        tipo: 'recebimento-atrasado' as const,
        id: `${o.recebimento.id}:${m}`,
        valor: o.recebimento.valor,
        desde: o.vencimento,
      })),
  )

  const devolucoesAtrasadas: ItemAtencao[] = contasPorPessoa(dados, mes, hoje)
    .filter((c) => c.sentido === 'devem' && c.atrasado > 0 && naVisao(c.credor, visao))
    .map((c) => {
      const maisAntigo = c.itensComData.find(
        (i) => compararDatas(i.vencimento, hoje) < 0 && i.valor - i.pago > 0,
      )
      return {
        tipo: 'devolucao-atrasada' as const,
        id: c.pessoaId,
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
    ...recebimentosAtrasados.sort(porData),
    ...devolucoesAtrasadas.sort(porData),
    ...dasn,
  ]
}

// Resumo do mês na visão escolhida ('casal', 'junto' ou e-mail de uma pessoa
// do casal). Saldo por caixa (mês do pagamento); categorias, quem gastou e
// críticas por competência (mês do vencimento/fatura).
export function resumoDoMes(dados: DadosContas, mes: Mes, visao: Visao, hoje: Data): ResumoDoMes {
  const ctx = contexto(dados, hoje)

  const { entrou, saiu } = caixaDoMes(ctx, mes, visao)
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
