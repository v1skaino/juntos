// Pagamento de contas, juros/desconto e pagar com cartão. Ver "Contas
// (gastos)" (pagar, pagar com cartão) em
// docs/superpowers/specs/2026-12-11-contas-design.md.

import { compararDatas, mesDe, somarMeses } from '@/shared/domain/contas/datas'
import type { Agora, PlanoDeEscrita } from '@/shared/domain/contas/editar-regra'
import { faturaDoMes } from '@/shared/domain/contas/faturas'
import { contasComDas, parcelasDaConta, type Parcela } from '@/shared/domain/contas/ocorrencias'
import type { Centavos, Conta, DadosContas, Data, Pagamento } from '@/shared/domain/contas/types'

// Como pagar uma parcela com cartão: qual cartão, em quantas vezes, o total
// que ficou no cartão (com juros) e a data da compra nele.
export type OpcoesPagarComCartao = {
  cartaoId: string
  vezes: number
  totalNoCartao: Centavos
  data: Data
}

export type EstadoDaParcela = {
  status: 'aberta' | 'vencida' | 'paga' | 'paga-via-cartao'
  pagamento?: Pagamento
  juros: Centavos
  desconto: Centavos
}

function ativo(item: { apagadoEm?: string }): boolean {
  return !item.apagadoEm
}

// Pagamento (não apagado) de uma parcela sem cartão; em caso de mais de um,
// o mais novo por `criadoEm`.
function pagamentoDaParcela(
  dados: DadosContas,
  contaId: string,
  indice: number,
): Pagamento | undefined {
  return dados.pagamentos
    .filter(
      (p) =>
        ativo(p) &&
        p.alvo.tipo === 'parcela' &&
        p.alvo.contaId === contaId &&
        p.alvo.indice === indice,
    )
    .reduce<Pagamento | undefined>(
      (maisNovo, p) => (maisNovo && maisNovo.criadoEm > p.criadoEm ? maisNovo : p),
      undefined,
    )
}

// Juros (pagou a mais) e desconto (pagou a menos) de um pagamento comum
// (fora de cartão: cartão nunca tem desconto, a fatura não aceita valor
// menor que o total).
export function jurosEDesconto(
  previsto: Centavos,
  pago: Centavos,
): { juros: Centavos; desconto: Centavos } {
  return {
    juros: pago > previsto ? pago - previsto : 0,
    desconto: pago < previsto ? previsto - pago : 0,
  }
}

// Estado de uma parcela: parcela de cartão segue o status da fatura em que
// caiu (sem juros/desconto próprios, que são da fatura); fora do cartão,
// olha o pagamento mais novo da parcela — pago via cartão (`viaCartaoContaId`)
// tem status próprio e os juros marcados naquele momento; pago comum calcula
// juros/desconto pelo valor pago; sem pagamento, vencida depois do vencimento.
export function estadoDaParcela(parcela: Parcela, dados: DadosContas, hoje: Data): EstadoDaParcela {
  if (parcela.cartaoId && parcela.mesFatura) {
    const fatura = faturaDoMes(dados, parcela.cartaoId, parcela.mesFatura, hoje)
    // 'fechada' colapsa para 'aberta' porque o enum de Parcela não tem 'fechada'.
    const status: EstadoDaParcela['status'] =
      fatura.status === 'paga' ? 'paga' : fatura.status === 'vencida' ? 'vencida' : 'aberta'
    return {
      status,
      ...(fatura.pagamento && { pagamento: fatura.pagamento }),
      juros: 0,
      desconto: 0,
    }
  }

  const pagamento = pagamentoDaParcela(dados, parcela.contaId, parcela.indice)
  if (!pagamento) {
    const status: EstadoDaParcela['status'] =
      compararDatas(hoje, parcela.vencimento) > 0 ? 'vencida' : 'aberta'
    return { status, juros: 0, desconto: 0 }
  }

  if (pagamento.viaCartaoContaId) {
    return {
      status: 'paga-via-cartao',
      pagamento,
      juros: pagamento.jurosMarcados ?? 0,
      desconto: 0,
    }
  }

  const { juros, desconto } = jurosEDesconto(parcela.valor, pagamento.valor)
  return { status: 'paga', pagamento, juros, desconto }
}

// Plano de "pagar com cartão" (só parcela fora de cartão; vezes inteiro ≥ 1
// e total no cartão > 0): a parcela original vale zero no saldo (o
// pagamento marca isso e aponta `viaCartaoContaId`); cria-se uma compra nova
// no cartão escolhido, mesma categoria e dono da conta original; os juros
// (total no cartão − valor da parcela, nunca negativo) são só uma marcação,
// com data de hoje (mês da ação), não a data da compra no cartão.
export function planoPagarComCartao(
  parcela: Parcela,
  conta: Conta,
  opcoes: OpcoesPagarComCartao,
  agora: Agora,
): { conta: Conta; pagamento: Pagamento; juros: Centavos } {
  if (parcela.cartaoId) throw new Error('Essa conta já está no cartão.')
  if (!Number.isInteger(opcoes.vezes) || opcoes.vezes < 1) {
    throw new Error('O número de vezes precisa ser um número inteiro maior que zero.')
  }
  if (opcoes.totalNoCartao <= 0) {
    throw new Error('O total no cartão precisa ser maior que zero.')
  }
  const juros = Math.max(0, opcoes.totalNoCartao - parcela.valor)

  const novaConta: Conta = {
    id: agora.id(),
    criadoEm: agora.hoje,
    criadoPor: agora.quem,
    descricao: `${conta.descricao} (pago com cartão)`,
    tipo: opcoes.vezes === 1 ? 'avista' : 'parcelada',
    valorTotal: opcoes.totalNoCartao,
    parcelas: opcoes.vezes,
    jaPagas: 0,
    data: opcoes.data,
    cartaoId: opcoes.cartaoId,
    dono: conta.dono,
    categoriaId: conta.categoriaId,
  }

  const pagamento: Pagamento = {
    id: agora.id(),
    criadoEm: agora.hoje,
    criadoPor: agora.quem,
    alvo: { tipo: 'parcela', contaId: parcela.contaId, indice: parcela.indice },
    valor: 0,
    data: agora.hoje,
    quem: agora.quem,
    viaCartaoContaId: novaConta.id,
    jurosMarcados: juros,
  }

  return { conta: novaConta, pagamento, juros }
}

// Se alguma parcela da conta gerada por "pagar com cartão" já está numa
// fatura paga: apagar a compra agora reduziria o total lançado daquela
// fatura, fazendo o pagamento dela (que não muda) virar juros fantasma.
function compraJaEstaEmFaturaPaga(dados: DadosContas, conta: Conta, agora: Agora): boolean {
  return parcelasDaConta(conta, dados, mesDe(agora.hoje)).some(
    (p) =>
      p.cartaoId &&
      p.mesFatura &&
      faturaDoMes(dados, p.cartaoId, p.mesFatura, agora.hoje).status === 'paga',
  )
}

// Desmarcar um pagamento: apaga o pagamento e, se ele foi feito "com
// cartão", apaga também a compra gerada naquele cartão — a não ser que essa
// compra já esteja numa fatura paga (aí é preciso desmarcar a fatura
// primeiro).
export function desmarcarPagamento(
  dados: DadosContas,
  pagamentoId: string,
  agora: Agora,
): { atualizar: PlanoDeEscrita['atualizar'] } {
  const pagamento = dados.pagamentos.find((p) => p.id === pagamentoId && ativo(p))
  if (!pagamento) throw new Error(`Pagamento ${pagamentoId} não encontrado`)

  if (pagamento.viaCartaoContaId) {
    const contaGerada = dados.contas.find((c) => c.id === pagamento.viaCartaoContaId && ativo(c))
    if (contaGerada && compraJaEstaEmFaturaPaga(dados, contaGerada, agora)) {
      throw new Error(
        'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.',
      )
    }
  }

  const atualizar: PlanoDeEscrita['atualizar'] = [
    { aba: 'pagamentos', id: pagamentoId, campos: { apagadoEm: agora.hoje } },
  ]
  if (pagamento.viaCartaoContaId) {
    atualizar.push({
      aba: 'contas',
      id: pagamento.viaCartaoContaId,
      campos: { apagadoEm: agora.hoje },
    })
  }

  return { atualizar }
}

// A parcela `indice` da conta `contaId` existe em `dados` (conta ativa, não
// removida por exceção nem cortada pelo fim da regra)?
function parcelaExiste(dados: DadosContas, contaId: string, indice: number): boolean {
  const conta = contasComDas(dados).find((c) => c.id === contaId && ativo(c))
  if (!conta) return false
  // Folga de 2 meses: compra no cartão pode cair na fatura seguinte.
  const horizonte = somarMeses(mesDe(conta.data), indice + 2)
  return parcelasDaConta(conta, dados, horizonte).some((p) => p.indice === indice)
}

// Ao apagar uma conta (em qualquer escopo): os pagamentos ativos das
// parcelas que existiam `antes` e deixam de existir `depois` também são
// apagados, no mesmo plano — apagar a conta tira do caixa o que foi pago por
// ela de forma explícita e igual em todo escopo (e o "desfazer" volta os
// dois juntos), sem pagamento solto apontando para parcela que não existe.
export function pagamentosDeParcelasApagadas(
  antes: DadosContas,
  depois: DadosContas,
  hoje: Data,
): PlanoDeEscrita['atualizar'] {
  return antes.pagamentos
    .filter(
      (p): p is Pagamento & { alvo: { tipo: 'parcela' } } => ativo(p) && p.alvo.tipo === 'parcela',
    )
    .filter(
      (p) =>
        parcelaExiste(antes, p.alvo.contaId, p.alvo.indice) &&
        !parcelaExiste(depois, p.alvo.contaId, p.alvo.indice),
    )
    .map((p) => ({ aba: 'pagamentos' as const, id: p.id, campos: { apagadoEm: hoje } }))
}
