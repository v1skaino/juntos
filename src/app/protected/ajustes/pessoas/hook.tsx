import { useMemo } from 'react'
import { limparNome, pessoaAtiva, pessoaComNome } from '@/shared/domain/contas/nomes-de-pessoas'
import type { Pessoa } from '@/shared/domain/contas/types'
import { useAcao, type ResultadoAcao } from '@/shared/hooks/use-acao'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'

export const MENSAGEM_NOME_VAZIO = 'Digite um nome.'
export const MENSAGEM_DUPLICADA = 'Já existe uma pessoa com esse nome.'

// Confere o nome antes de salvar (vazio ou repetido não grava).
function conferirNome(pessoas: Pessoa[], nome: string, excetoId?: string): string {
  const limpo = limparNome(nome)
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
