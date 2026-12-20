import { useMemo } from 'react'
import type { Pessoa } from '@/shared/domain/contas/types'
import { useAcao, type ResultadoAcao } from '@/shared/hooks/use-acao'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'

// Nome comparável: sem acento, sem diferença de maiúscula e sem espaço
// sobrando ("  Mãe  da yasmin" ≡ "mae da Yasmin").
// TODO(unificar): igual ao `normalizarNome` de `EscolherPessoa` (Lançar
// conta); quando ele estiver no main, usar o de lá.
export function normalizarNome(nome: string): string {
  return nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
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

export const MENSAGEM_NOME_VAZIO = 'Digite um nome.'
export const MENSAGEM_DUPLICADA = 'Já existe uma pessoa com esse nome.'

// Confere o nome antes de salvar (vazio ou repetido não grava).
function conferirNome(pessoas: Pessoa[], nome: string, excetoId?: string): string {
  const limpo = nome.trim().replace(/\s+/g, ' ')
  if (!limpo) throw new Error(MENSAGEM_NOME_VAZIO)
  if (pessoaComNome(pessoas, limpo, excetoId)) throw new Error(MENSAGEM_DUPLICADA)
  return limpo
}

type UsePessoasPage = {
  pessoas: Pessoa[]
  criar: ResultadoAcao<[nome: string]>
  renomear: ResultadoAcao<[pessoa: Pessoa, nome: string]>
}

// Pessoas de fora (quem deve ou a quem vocês devem): criar e renomear, sem
// deixar cadastrar duas com o mesmo nome.
export function usePessoasPage(): UsePessoasPage {
  useCena('topo')
  const { dados, acoes } = useContas()
  const todas = useMemo(() => dados?.pessoas ?? [], [dados])
  const pessoas = useMemo(
    () => todas.filter(pessoaAtiva).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [todas],
  )

  const criar = useAcao(async (nome: string) => {
    await acoes.salvarPessoa({ nome: conferirNome(todas, nome) })
  })

  const renomear = useAcao(async (pessoa: Pessoa, nome: string) => {
    await acoes.salvarPessoa({ ...pessoa, nome: conferirNome(todas, nome, pessoa.id) })
  })

  return { pessoas, criar, renomear }
}
