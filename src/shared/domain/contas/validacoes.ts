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

type CamposValidados = Pick<
  Conta,
  'tipo' | 'parcelas' | 'jaPagas' | 'valorTotal' | 'cartaoId' | 'dia'
>

// Conta: parcelas inteiras ≥ 1 (a assinatura repete sem fim e não usa o
// número de parcelas: a célula vazia na planilha é aceita); valor diferente
// de zero — negativo só numa compra no cartão (estorno/crédito, item negativo
// da fatura); dia da série sem cartão entre 1 e 31. Parcelada com ≥ 2
// parcelas e já pagas de 0 até parcelas (célula vazia vale zero; todas pagas
// é uma compra quitada) — essas duas só na criação (`anterior` ausente) ou
// quando tipo, parcelas ou já pagas fazem parte da mudança: renomear uma
// linha antiga nunca trava.
export function validarConta<T extends CamposValidados>(conta: T, anterior?: CamposValidados) {
  const semParcelasNaAssinatura = conta.tipo === 'assinatura' && conta.parcelas === undefined
  if (!semParcelasNaAssinatura && (!Number.isInteger(conta.parcelas) || conta.parcelas < 1)) {
    throw new Error('O número de parcelas precisa ser um número inteiro maior que zero.')
  }
  const mudou = (campo: 'tipo' | 'parcelas' | 'jaPagas') =>
    !anterior || conta[campo] !== anterior[campo]
  if (conta.tipo === 'parcelada' && conta.parcelas < 2 && (mudou('tipo') || mudou('parcelas'))) {
    throw new Error('Parcelada precisa de pelo menos 2 parcelas.')
  }
  if (conta.jaPagas !== undefined && (mudou('jaPagas') || mudou('parcelas') || mudou('tipo'))) {
    const passou = conta.tipo === 'parcelada' && conta.jaPagas > conta.parcelas
    if (!Number.isInteger(conta.jaPagas) || conta.jaPagas < 0 || passou) {
      throw new Error('As parcelas já pagas precisam ser de 0 até o número de parcelas.')
    }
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

// Movimento de dívida (empréstimo ou abatimento): valor maior que zero; com
// `parcelas` (empréstimo parcelado combinado), parcelas inteiras ≥ 1 e o
// primeiro vencimento informado.
export function validarMovimento(
  movimento: Pick<MovimentoDivida, 'valor' | 'parcelas' | 'primeiroVencimento'>,
) {
  validarCentavos(movimento.valor)
  if (movimento.valor <= 0) throw new Error('O valor precisa ser maior que zero.')
  if (movimento.parcelas === undefined) return
  if (!Number.isInteger(movimento.parcelas) || movimento.parcelas < 1) {
    throw new Error('O número de parcelas precisa ser um número inteiro maior que zero.')
  }
  if (!movimento.primeiroVencimento) throw new Error('Informe o primeiro vencimento.')
}
