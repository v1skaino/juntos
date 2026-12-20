// Faturas de cartão, ajuste de valor e limite. Ver "Cartões" em
// docs/superpowers/specs/2026-12-11-contas-design.md.

import { compararDatas, mesDe, somarMeses } from '@/shared/domain/contas/datas'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import { datasDaFatura } from '@/shared/domain/contas/fatura-calendario'
import {
  cartaoDaConta,
  contasComDas,
  ocorrenciasDoMes,
  parcelasDaConta,
  type Parcela,
} from '@/shared/domain/contas/ocorrencias'
import type {
  AjusteFatura,
  Cartao,
  Centavos,
  Conta,
  DadosContas,
  Data,
  Mes,
  Pagamento,
} from '@/shared/domain/contas/types'

export type ItemFatura = Parcela & { conta: Conta; tipoItem: 'compra' | 'estorno' | 'ajuste' }

export type FaturaDoMes = {
  mes: Mes
  fechamento: Data
  vencimento: Data
  itens: ItemFatura[]
  somaLancada: Centavos
  ajuste?: { tipo: 'outros' | 'juros'; valor: Centavos }
  total: Centavos
  status: 'aberta' | 'fechada' | 'vencida' | 'paga'
  pagamento?: Pagamento
  juros: Centavos
  porDono: Record<string, Centavos>
  porEmprestimo: Record<string, Centavos>
}

export type LimiteDoCartao = {
  limite: Centavos
  usado: Centavos
  disponivel: Centavos
  emprestadoPorPessoa: Record<string, Centavos>
}

function ativo(item: { apagadoEm?: string }): boolean {
  return !item.apagadoEm
}

function cartaoAtivo(dados: DadosContas, cartaoId: string): Cartao {
  const cartao = dados.cartoes.find((c) => c.id === cartaoId && ativo(c))
  if (!cartao) throw new Error(`Cartão ${cartaoId} não encontrado`)
  return cartao
}

// Ajuste mais recente (por `criadoEm`) do cartão/mês, entre os não apagados.
function ajusteDoMes(dados: DadosContas, cartaoId: string, mes: Mes): AjusteFatura | undefined {
  return dados.ajustesFatura
    .filter((a) => ativo(a) && a.cartaoId === cartaoId && a.mes === mes)
    .reduce<AjusteFatura | undefined>(
      (maisNovo, a) => (maisNovo && maisNovo.criadoEm > a.criadoEm ? maisNovo : a),
      undefined,
    )
}

// Pagamento (não apagado) da fatura do cartão/mês, se houver.
function pagamentoDaFatura(dados: DadosContas, cartaoId: string, mes: Mes): Pagamento | undefined {
  return dados.pagamentos
    .filter(
      (p) =>
        ativo(p) && p.alvo.tipo === 'fatura' && p.alvo.cartaoId === cartaoId && p.alvo.mes === mes,
    )
    .reduce<Pagamento | undefined>(
      (maisNovo, p) => (maisNovo && maisNovo.criadoEm > p.criadoEm ? maisNovo : p),
      undefined,
    )
}

// Item sintético da diferença do ajuste ("Outros (não lançado)" ou "Juros e
// encargos"), dono = dono do cartão.
function itemDoAjuste(
  dados: DadosContas,
  cartao: Cartao,
  mes: Mes,
  ajuste: AjusteFatura,
  valor: Centavos,
  vencimento: Data,
): ItemFatura {
  // Planilhas antigas têm a entrada "Outros" também marcada como fixa.
  const categoriaOutros = dados.categorias.find(
    (c) => c.fixa === 'outros' && c.tipo === 'gasto' && ativo(c),
  )
  const conta: Conta = {
    id: `ajuste:${ajuste.id}`,
    criadoEm: ajuste.criadoEm,
    criadoPor: ajuste.criadoPor,
    descricao: ajuste.tipo === 'outros' ? 'Outros (não lançado)' : 'Juros e encargos',
    tipo: 'avista',
    valorTotal: valor,
    parcelas: 1,
    jaPagas: 0,
    data: vencimento,
    dono: cartao.dono,
    categoriaId: categoriaOutros?.id ?? 'outros',
    cartaoId: cartao.id,
    ehAjuste: ajuste.tipo,
  }
  return {
    contaId: conta.id,
    indice: 1,
    total: 1,
    valor,
    vencimento,
    mesCompetencia: mes,
    cartaoId: cartao.id,
    mesFatura: mes,
    anteriorAoInicio: false,
    conta,
    tipoItem: 'ajuste',
  }
}

// Itens reais (compra/estorno) da fatura: parcelas de contas com
// competência no mês da fatura, naquele cartão.
function itensReais(dados: DadosContas, cartaoId: string, mes: Mes): ItemFatura[] {
  const contas = contasComDas(dados)
  return ocorrenciasDoMes(dados, mes)
    .filter((p) => p.cartaoId === cartaoId)
    .map((p) => {
      const conta = contas.find((c) => c.id === p.contaId)
      if (!conta) throw new Error(`Conta ${p.contaId} não encontrada`)
      return { ...p, conta, tipoItem: p.valor < 0 ? ('estorno' as const) : ('compra' as const) }
    })
}

// Empréstimo entre o casal: "Emprestado para" um e-mail do casal (qualquer
// id que não seja de uma `Pessoa` de fora), como em `resumo.ts`.
function emprestadaNoCasal(dados: DadosContas, conta: Conta): boolean {
  return !!conta.emprestadoPara && !dados.pessoas.some((p) => p.id === conta.emprestadoPara)
}

// Parte de cada dono na fatura, com a mesma regra do resumo: emprestado
// entre o casal conta para quem pegou emprestado; emprestado para alguém de
// fora fica de fora (vai para `porEmprestimo`). Assim `porDono` +
// `porEmprestimo` somam o total da fatura.
function agruparPorDono(dados: DadosContas, itens: ItemFatura[]): Record<string, Centavos> {
  const porDono: Record<string, Centavos> = {}
  for (const item of itens) {
    const { conta } = item
    if (conta.emprestadoPara && !emprestadaNoCasal(dados, conta)) continue
    const dono = conta.emprestadoPara ?? conta.dono
    porDono[dono] = (porDono[dono] ?? 0) + item.valor
  }
  return porDono
}

// Compras emprestadas para pessoas de fora, por pessoa.
function agruparPorEmprestimo(dados: DadosContas, itens: ItemFatura[]): Record<string, Centavos> {
  const porEmprestimo: Record<string, Centavos> = {}
  for (const item of itens) {
    const pessoa = item.conta.emprestadoPara
    if (!pessoa || emprestadaNoCasal(dados, item.conta)) continue
    porEmprestimo[pessoa] = (porEmprestimo[pessoa] ?? 0) + item.valor
  }
  return porEmprestimo
}

// A fatura de `cartaoId` identificada pelo mês de vencimento `mes`: itens
// lançados, ajuste do valor do banco (se houver), status e pagamento.
export function faturaDoMes(
  dados: DadosContas,
  cartaoId: string,
  mes: Mes,
  hoje: Data,
): FaturaDoMes {
  const cartao = cartaoAtivo(dados, cartaoId)
  const { fechamento, vencimento } = datasDaFatura(mes, cartao)

  const reais = itensReais(dados, cartaoId, mes)
  const somaLancada = reais.reduce((soma, item) => soma + item.valor, 0)

  const ajusteFatura = ajusteDoMes(dados, cartaoId, mes)
  const ajuste = ajusteFatura
    ? { tipo: ajusteFatura.tipo, valor: diferencaDoAjuste(somaLancada, ajusteFatura.valorBanco) }
    : undefined

  const itemAjuste =
    ajuste && ajusteFatura && ajuste.valor > 0
      ? [itemDoAjuste(dados, cartao, mes, ajusteFatura, ajuste.valor, vencimento)]
      : []
  const itens = [...reais, ...itemAjuste]

  const total = ajusteFatura ? Math.max(ajusteFatura.valorBanco, somaLancada) : somaLancada

  const pagamento = pagamentoDaFatura(dados, cartaoId, mes)

  // Fatura sem nada a pagar (vazia ou só com estorno) nunca fica vencida:
  // passado o vencimento, continua fechada.
  const status: FaturaDoMes['status'] = pagamento
    ? 'paga'
    : compararDatas(hoje, fechamento) < 0
      ? 'aberta'
      : compararDatas(hoje, vencimento) <= 0 || total <= 0
        ? 'fechada'
        : 'vencida'

  const jurosPagos = pagamento ? jurosDoPagamento(total, pagamento.valor) : 0
  const jurosDoAjuste = ajuste?.tipo === 'juros' ? ajuste.valor : 0
  const juros = jurosPagos + jurosDoAjuste

  return {
    mes,
    fechamento,
    vencimento,
    itens,
    somaLancada,
    ...(ajuste && { ajuste }),
    total,
    status,
    ...(pagamento && { pagamento }),
    juros,
    porDono: agruparPorDono(dados, itens),
    porEmprestimo: agruparPorEmprestimo(dados, itens),
  }
}

// A fatura que importa agora num cartão: a vencida (sem pagar, com algo a
// pagar e que não venceu antes do início das contas) mais antiga; sem
// nenhuma, a primeira que ainda não venceu (aberta ou fechada).
export function faturaAtual(dados: DadosContas, cartaoId: string, hoje: Data): FaturaDoMes {
  const mesDeHoje = mesDe(hoje)
  for (let mes = mesDe(dados.config.dataInicio); mes <= mesDeHoje; mes = somarMeses(mes, 1)) {
    const fatura = faturaDoMes(dados, cartaoId, mes, hoje)
    if (compararDatas(fatura.vencimento, dados.config.dataInicio) < 0) continue
    if (fatura.status === 'vencida') return fatura
  }
  const doMes = faturaDoMes(dados, cartaoId, mesDeHoje, hoje)
  return compararDatas(doMes.vencimento, hoje) >= 0
    ? doMes
    : faturaDoMes(dados, cartaoId, somarMeses(mesDeHoje, 1), hoje)
}

// Limite do cartão: ocupado pela soma de todas as parcelas ainda não pagas
// (de faturas sem pagamento), exceto as anteriores ao início do uso do app,
// mais a diferença do ajuste ("Outros"/"Juros e encargos") de cada fatura
// ainda não paga (e que não venceu antes do início das contas).
export function limiteDoCartao(dados: DadosContas, cartaoId: string, hoje: Data): LimiteDoCartao {
  const cartao = cartaoAtivo(dados, cartaoId)
  const mesLimite = mesDe(hoje)

  const contas = contasComDas(dados).filter((c) => cartaoDaConta(c, dados)?.id === cartaoId)

  const naoPagas: { parcela: Parcela; conta: Conta }[] = []
  for (const conta of contas) {
    for (const parcela of parcelasDaConta(conta, dados, mesLimite)) {
      if (parcela.anteriorAoInicio) continue
      if (pagamentoDaFatura(dados, cartaoId, parcela.mesFatura as Mes)) continue
      naoPagas.push({ parcela, conta })
    }
  }

  const mesesAjustados = new Set(
    dados.ajustesFatura.filter((a) => ativo(a) && a.cartaoId === cartaoId).map((a) => a.mes),
  )
  let ajustesNaoPagos = 0
  for (const mes of mesesAjustados) {
    const fatura = faturaDoMes(dados, cartaoId, mes, hoje)
    if (fatura.status === 'paga') continue
    if (compararDatas(fatura.vencimento, dados.config.dataInicio) < 0) continue
    ajustesNaoPagos += fatura.ajuste?.valor ?? 0
  }

  const usado = naoPagas.reduce((soma, { parcela }) => soma + parcela.valor, 0) + ajustesNaoPagos

  const emprestadoPorPessoa: Record<string, Centavos> = {}
  for (const { parcela, conta } of naoPagas) {
    if (!conta.emprestadoPara) continue
    emprestadoPorPessoa[conta.emprestadoPara] =
      (emprestadoPorPessoa[conta.emprestadoPara] ?? 0) + parcela.valor
  }

  return { limite: cartao.limite, usado, disponivel: cartao.limite - usado, emprestadoPorPessoa }
}

// Diferença que um ajuste com `valorBanco` criaria sobre o `somaLancada`
// (o item "Outros (não lançado)"/"Juros e encargos"); nunca negativa.
export function diferencaDoAjuste(somaLancada: Centavos, valorBanco: Centavos): Centavos {
  return Math.max(0, valorBanco - somaLancada)
}

// Juros de pagar `valor` numa fatura de `total`: o que passou do total
// (nunca negativo — pagar menos é recusado por `validarPagamentoFatura`).
export function jurosDoPagamento(total: Centavos, valor: Centavos): Centavos {
  return Math.max(0, valor - total)
}

// Valida o pagamento de uma fatura: não existe pagamento parcial, o valor
// pago nunca pode ser menor que o total.
export function validarPagamentoFatura(
  total: Centavos,
  valor: Centavos,
): { ok: true } | { ok: false; mensagem: string } {
  if (valor < total) {
    return {
      ok: false,
      mensagem: `O valor pago não pode ser menor que o total da fatura (${formatarReais(total)}).`,
    }
  }
  return { ok: true }
}

// Valida o ajuste de fatura: o valor do banco não pode ser menor que a
// soma já lançada.
export function validarAjuste(
  somaLancada: Centavos,
  valorBanco: Centavos,
): { ok: true } | { ok: false; mensagem: string } {
  if (valorBanco < somaLancada) {
    return {
      ok: false,
      mensagem: `O valor não pode ser menor que o que já foi lançado (${formatarReais(somaLancada)}).`,
    }
  }
  return { ok: true }
}
