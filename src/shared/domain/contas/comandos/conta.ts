import {
  editarRegra,
  type Agora,
  type EscopoEdicao,
  type PlanoDeEscrita,
} from '@/shared/domain/contas/editar-regra'
import { contasComDas } from '@/shared/domain/contas/ocorrencias'
import { pagamentosDeParcelasApagadas } from '@/shared/domain/contas/pagamentos'
import type { Conta, DadosContas } from '@/shared/domain/contas/types'
import { validarConta } from '@/shared/domain/contas/validacoes'
import {
  aplicarSemMexerEmFaturaPaga,
  ativo,
  diferencas,
  montarSalvar,
  PLANO_VAZIO,
  type ParaSalvar,
  type ResultadoComando,
} from './comum'

// Conta nova entra como está; conta existente (inclusive o DAS) é editada no
// escopo pedido a partir da parcela `indice`. Nos dois casos, nada pode mudar
// o total de uma fatura já paga.
export function salvarConta(
  dados: DadosContas,
  conta: ParaSalvar<Conta>,
  escopo: EscopoEdicao = 'todos',
  indice = 1,
  agora: Agora,
): ResultadoComando {
  validarConta(conta)
  const existente = conta.id
    ? contasComDas(dados).find((c) => c.id === conta.id && ativo(c))
    : undefined
  let plano: PlanoDeEscrita
  if (!existente) {
    plano = montarSalvar(dados, 'contas', conta, agora).plano
  } else {
    const mudancas = diferencas(existente, conta) as Partial<Conta>
    if (Object.keys(mudancas).length === 0) return { plano: PLANO_VAZIO }
    plano = editarRegra(dados, existente.id, indice, mudancas, escopo, agora)
  }
  aplicarSemMexerEmFaturaPaga(dados, plano, agora.hoje)
  return { plano }
}

// Apaga a conta no escopo pedido. Os pagamentos das parcelas que deixam de
// existir vão junto (e voltam no desfazer).
export function apagarConta(
  dados: DadosContas,
  id: string,
  escopo: EscopoEdicao = 'todos',
  indice = 1,
  agora: Agora,
): ResultadoComando {
  const regra = editarRegra(dados, id, indice, { apagadoEm: agora.hoje }, escopo, agora)
  const depois = aplicarSemMexerEmFaturaPaga(dados, regra, agora.hoje)
  const plano: PlanoDeEscrita = {
    ...regra,
    atualizar: [...regra.atualizar, ...pagamentosDeParcelasApagadas(dados, depois, agora.hoje)],
  }
  return { plano, exclusao: true }
}
