import type { Agora } from '@/shared/domain/contas/editar-regra'
import type { Cartao, DadosContas } from '@/shared/domain/contas/types'
import { validarCartao } from '@/shared/domain/contas/validacoes'
import {
  aplicarSemMexerEmFaturaPaga,
  ativo,
  montarSalvar,
  type ParaSalvar,
  type ResultadoComando,
} from './comum'

// Cartão com compras só pode ser arquivado; mudar fechamento/vencimento
// não pode mover compras de/para uma fatura já paga.
export function salvarCartao(
  dados: DadosContas,
  cartao: ParaSalvar<Cartao>,
  agora: Agora,
): ResultadoComando<Cartao> {
  validarCartao(cartao)
  const resultado = montarSalvar(dados, 'cartoes', cartao, agora)
  if (resultado.exclusao) {
    const temCompras = dados.contas.some((c) => ativo(c) && c.cartaoId === cartao.id)
    if (temCompras) throw new Error('Esse cartão tem compras. Arquive em vez de apagar.')
  } else {
    aplicarSemMexerEmFaturaPaga(dados, resultado.plano, agora.hoje)
  }
  return resultado
}
