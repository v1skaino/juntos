import type { Agora } from '@/shared/domain/contas/editar-regra'
import type {
  Categoria,
  Config,
  DadosContas,
  Pessoa,
  Preferencia,
  Tema,
} from '@/shared/domain/contas/types'
import {
  ativo,
  montarSalvar,
  novoRegistro,
  PLANO_VAZIO,
  planoInserir,
  type ParaSalvar,
  type ResultadoComando,
} from './comum'

export function salvarPessoa(
  dados: DadosContas,
  pessoa: ParaSalvar<Pessoa>,
  agora: Agora,
): ResultadoComando<Pessoa> {
  return montarSalvar(dados, 'pessoas', pessoa, agora)
}

// Categoria em uso (conta, entrada ou recebimento ativos) só pode ser
// escondida.
export function salvarCategoria(
  dados: DadosContas,
  categoria: ParaSalvar<Categoria>,
  agora: Agora,
): ResultadoComando<Categoria> {
  const resultado = montarSalvar(dados, 'categorias', categoria, agora)
  if (resultado.exclusao) {
    const usa = (i: { apagadoEm?: string; categoriaId: string }) =>
      ativo(i) && i.categoriaId === categoria.id
    if (dados.contas.some(usa) || dados.entradas.some(usa) || dados.recebimentos.some(usa)) {
      throw new Error('Essa categoria está em uso. Esconda em vez de apagar.')
    }
  }
  return resultado
}

// A configuração não tem `id`: vai inteira, fora do plano (não depende dos
// dados nem de quem/quando).
export function salvarConfig(_dados: DadosContas, config: Config): ResultadoComando {
  return { plano: PLANO_VAZIO, config }
}

// Tema de quem está usando: cria a preferência do e-mail ou muda só o tema.
export function salvarTema(dados: DadosContas, tema: Tema, agora: Agora): ResultadoComando {
  const existente = dados.preferencias.find((p) => p.email === agora.quem && ativo(p))
  if (existente) {
    if (existente.tema === tema) return { plano: PLANO_VAZIO }
    return {
      plano: {
        inserir: {},
        atualizar: [{ aba: 'preferencias', id: existente.id, campos: { tema } }],
      },
    }
  }
  const preferencia: Preferencia = { ...novoRegistro(agora), email: agora.quem, tema }
  return { plano: planoInserir('preferencias', preferencia) }
}
