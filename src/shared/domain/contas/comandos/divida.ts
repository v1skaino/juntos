import { mesDe } from '@/shared/domain/contas/datas'
import type { Agora } from '@/shared/domain/contas/editar-regra'
import {
  alocarDevolucao,
  contasPorPessoa,
  type ContaPessoa,
  type EscolhaDevolucao,
} from '@/shared/domain/contas/pessoas'
import type {
  Centavos,
  DadosContas,
  Data,
  Mes,
  MovimentoDivida,
} from '@/shared/domain/contas/types'
import { validarMovimento } from '@/shared/domain/contas/validacoes'
import {
  montarSalvar,
  novoRegistro,
  planoInserir,
  type ParaSalvar,
  type ResultadoComando,
} from './comum'

/** Qual conta da pessoa recebe a devolução, quando ela tem mais de uma. */
export type ContaDaDevolucao = {
  sentido?: MovimentoDivida['sentido']
  credor?: string
}

export function salvarMovimentoDivida(
  dados: DadosContas,
  movimento: ParaSalvar<MovimentoDivida>,
  agora: Agora,
): ResultadoComando<MovimentoDivida> {
  validarMovimento(movimento)
  return montarSalvar(dados, 'movimentosDivida', movimento, agora)
}

// A conta da pessoa (com algo em aberto) que a devolução abate: tem que ser
// uma só depois de filtrar por `qual` (sentido e/ou credor).
export function contaDaDevolucao(
  dados: DadosContas,
  pessoaId: string,
  mes: Mes,
  hoje: Data,
  qual?: ContaDaDevolucao,
): ContaPessoa {
  const candidatas = contasPorPessoa(dados, mes, hoje).filter(
    (c) =>
      c.pessoaId === pessoaId &&
      c.total > 0 &&
      (!qual?.sentido || c.sentido === qual.sentido) &&
      (!qual?.credor || c.credor === qual.credor),
  )
  if (candidatas.length === 0) throw new Error('Não há nada em aberto com essa pessoa.')
  if (candidatas.length > 1) throw new Error('Escolha a qual dívida essa devolução se refere.')
  return candidatas[0]
}

// Devolução de uma pessoa: um abatimento na conta dela, alocado pelo padrão
// (atrasados primeiro) ou pela `escolha` do usuário.
export function devolucao(
  dados: DadosContas,
  pessoaId: string,
  valor: Centavos,
  data: Data,
  escolha: EscolhaDevolucao | undefined,
  qual: ContaDaDevolucao | undefined,
  agora: Agora,
): ResultadoComando {
  if (valor <= 0) throw new Error('O valor precisa ser maior que zero.')
  const mes = mesDe(data)
  const conta = contaDaDevolucao(dados, pessoaId, mes, agora.hoje, qual)
  const movimento: MovimentoDivida = {
    ...novoRegistro(agora),
    pessoaId,
    sentido: conta.sentido,
    tipo: 'abatimento',
    valor,
    data,
    descricao: 'Devolução',
    credor: conta.credor,
    alocacao: alocarDevolucao(conta, valor, mes, escolha),
  }
  return { plano: planoInserir('movimentosDivida', movimento) }
}
