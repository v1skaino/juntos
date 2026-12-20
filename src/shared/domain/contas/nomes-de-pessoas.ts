import type { Pessoa } from './types'

// Nomes das pessoas de fora (quem deve ou a quem o casal deve): um lugar só
// para comparar e limpar, usado pelo "+ Nova pessoa" (`EscolherPessoa`), pela
// tela de Pessoas dos Ajustes e pela nova dívida.

/** Nome comparável: sem acento, sem diferença de caixa e sem espaço sobrando. */
export function normalizarNome(nome: string): string {
  return nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

/** Nome para gravar: sem espaço nas pontas e com os do meio juntados. */
export function limparNome(nome: string): string {
  return nome.trim().replace(/\s+/g, ' ')
}

export function pessoaAtiva(p: Pessoa): boolean {
  return !p.apagadoEm && !p.arquivadaEm
}

/** Pessoa ativa com o mesmo nome (normalizado), fora a de `excetoId`. */
export function pessoaComNome(
  pessoas: Pessoa[],
  nome: string,
  excetoId?: string,
): Pessoa | undefined {
  const alvo = normalizarNome(nome)
  return pessoas.find((p) => pessoaAtiva(p) && p.id !== excetoId && normalizarNome(p.nome) === alvo)
}
