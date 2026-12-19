import type { Agora } from '@/shared/domain/contas/editar-regra'
import { contasComDas, type Parcela } from '@/shared/domain/contas/ocorrencias'
import {
  desmarcarPagamento as atualizacoesDesmarcar,
  planoPagarComCartao,
  type OpcoesPagarComCartao,
} from '@/shared/domain/contas/pagamentos'
import type { Centavos, DadosContas, Data } from '@/shared/domain/contas/types'
import {
  aplicarSemMexerEmFaturaPaga,
  garantirNaoPaga,
  novoPagamento,
  planoInserir,
  type ResultadoComando,
} from './comum'

// Paga uma parcela fora do cartão (a de cartão vai junto com a fatura).
export function pagarParcela(
  dados: DadosContas,
  parcela: Parcela,
  valor: Centavos,
  data: Data,
  agora: Agora,
): ResultadoComando {
  if (parcela.cartaoId) throw new Error('Parcela no cartão é paga junto com a fatura.')
  garantirNaoPaga(parcela, dados, agora.hoje)
  const alvo = { tipo: 'parcela', contaId: parcela.contaId, indice: parcela.indice } as const
  return { plano: planoInserir('pagamentos', novoPagamento(agora, alvo, valor, data)) }
}

// Paga uma parcela com cartão: a compra nova no cartão não pode cair numa
// fatura já paga.
export function pagarComCartao(
  dados: DadosContas,
  parcela: Parcela,
  opcoes: OpcoesPagarComCartao,
  agora: Agora,
): ResultadoComando {
  const conta = contasComDas(dados).find((c) => c.id === parcela.contaId)
  if (!conta) throw new Error(`Conta ${parcela.contaId} não encontrada`)
  if (!parcela.cartaoId) garantirNaoPaga(parcela, dados, agora.hoje)
  const gerado = planoPagarComCartao(parcela, conta, opcoes, agora)
  const plano = {
    inserir: { contas: [gerado.conta], pagamentos: [gerado.pagamento] },
    atualizar: [],
  }
  aplicarSemMexerEmFaturaPaga(dados, plano, agora.hoje)
  return { plano }
}

// Desmarca um pagamento (e a compra gerada, se foi com cartão). Pode ser
// desfeito.
export function desmarcarPagamento(dados: DadosContas, id: string, agora: Agora): ResultadoComando {
  return {
    plano: { inserir: {}, atualizar: atualizacoesDesmarcar(dados, id, agora).atualizar },
    exclusao: true,
  }
}
