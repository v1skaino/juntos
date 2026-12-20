// Validação mínima do que é salvo (conta, cartão, movimento de dívida),
// antes de montar o plano de escrita. Erro = mensagem para a tela.

import type { Cartao, Conta, MovimentoDivida } from '@/shared/domain/contas/types'

function validarDia(dia: number): void {
  if (!Number.isInteger(dia) || dia < 1 || dia > 31) {
    throw new Error('O dia precisa estar entre 1 e 31.')
  }
}

function validarCentavos(valor: number): void {
  if (!Number.isInteger(valor)) throw new Error('O valor precisa estar em centavos inteiros.')
}

// Conta: parcelas inteiras ≥ 1 (a assinatura repete sem fim e não usa o
// número de parcelas: a célula vazia na planilha é aceita); valor diferente
// de zero — negativo só numa compra no cartão (estorno/crédito, item negativo
// da fatura); dia da série sem cartão entre 1 e 31.
export function validarConta(
  conta: Pick<Conta, 'tipo' | 'parcelas' | 'valorTotal' | 'cartaoId' | 'dia'>,
) {
  const semParcelasNaAssinatura = conta.tipo === 'assinatura' && conta.parcelas === undefined
  if (!semParcelasNaAssinatura && (!Number.isInteger(conta.parcelas) || conta.parcelas < 1)) {
    throw new Error('O número de parcelas precisa ser um número inteiro maior que zero.')
  }
  validarCentavos(conta.valorTotal)
  if (conta.valorTotal === 0) throw new Error('O valor precisa ser maior que zero.')
  if (conta.valorTotal < 0 && !conta.cartaoId) {
    throw new Error('Valor negativo (estorno) só vale para compra no cartão.')
  }
  if (conta.dia !== undefined) validarDia(conta.dia)
}

// Cartão: dias de fechamento e vencimento entre 1 e 31.
export function validarCartao(cartao: Pick<Cartao, 'diaFechamento' | 'diaVencimento'>) {
  validarDia(cartao.diaFechamento)
  validarDia(cartao.diaVencimento)
}

// Movimento de dívida (empréstimo ou abatimento): valor maior que zero.
export function validarMovimento(movimento: Pick<MovimentoDivida, 'valor'>) {
  validarCentavos(movimento.valor)
  if (movimento.valor <= 0) throw new Error('O valor precisa ser maior que zero.')
}
