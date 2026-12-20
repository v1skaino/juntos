import { useState } from 'react'
import { useAcao, type ResultadoAcao } from '@/shared/hooks/use-acao'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import type { Categoria } from '@/shared/domain/contas/types'
import { hojeLocal } from '@/shared/utils/hoje-local'

export type TipoCategoria = Categoria['tipo']

export type ErroPorCategoria = { id: string; mensagem: string }

export type UseCategoriasPage = {
  aba: TipoCategoria
  setAba(tipo: TipoCategoria): void
  categorias: Categoria[]
  /** Id da categoria com uma ação (renomear/esconder/apagar) em andamento. */
  ocupadoId: string | null
  erro: ErroPorCategoria | null
  renomear(categoria: Categoria, nome: string): Promise<boolean>
  alternarEsconder(categoria: Categoria): Promise<boolean>
  apagar(categoria: Categoria): Promise<boolean>
  criar: ResultadoAcao<[string]>
}

function mensagemPadrao(err: unknown): string {
  return err instanceof Error ? err.message : 'Não deu pra salvar a categoria.'
}

// Categorias (em Ajustes): listas de gasto e de entrada; criar, renomear,
// esconder; apagar só quando não está em uso (ver "Categorias" em
// docs/superpowers/specs/2026-12-11-contas-design.md).
export function useCategoriasPage(): UseCategoriasPage {
  useCena('topo')

  const { dados, acoes } = useContas()
  // `EstadoDasContas` só renderiza a tela com `status: 'ready'`, que só
  // acontece depois de `dados` estar carregado — nunca deveria faltar aqui.
  if (!dados) throw new Error('Tela das contas sem dados carregados.')

  const [aba, setAba] = useState<TipoCategoria>('gasto')
  const [ocupadoId, setOcupadoId] = useState<string | null>(null)
  const [erro, setErro] = useState<ErroPorCategoria | null>(null)

  const categorias = dados.categorias
    .filter((categoria) => !categoria.apagadoEm && categoria.tipo === aba)
    .sort((a, b) => Number(a.escondida) - Number(b.escondida))

  // Renomear/esconder/apagar são ações por linha de uma lista dinâmica
  // (não dá para chamar `useAcao` uma vez por categoria): `ocupadoId` e
  // `erro` guardam de qual categoria é a ação em andamento/com erro, igual
  // ao padrão de `AparenciaPage` (`salvando`/`erro` por tema).
  async function executarNaCategoria(
    categoria: Categoria,
    montarPedido: (c: Categoria) => Parameters<typeof acoes.salvarCategoria>[0],
  ): Promise<boolean> {
    setErro(null)
    setOcupadoId(categoria.id)
    try {
      await acoes.salvarCategoria(montarPedido(categoria))
      return true
    } catch (err) {
      setErro({ id: categoria.id, mensagem: mensagemPadrao(err) })
      return false
    } finally {
      setOcupadoId(null)
    }
  }

  const renomear = (categoria: Categoria, nome: string) =>
    executarNaCategoria(categoria, (c) => ({ ...c, nome }))

  const alternarEsconder = (categoria: Categoria) =>
    executarNaCategoria(categoria, (c) => ({ ...c, escondida: !c.escondida }))

  const apagar = (categoria: Categoria) =>
    executarNaCategoria(categoria, (c) => ({ ...c, apagadoEm: hojeLocal() }))

  const criar = useAcao((nome: string) =>
    acoes.salvarCategoria({ nome, tipo: aba, escondida: false }),
  )

  return { aba, setAba, categorias, ocupadoId, erro, renomear, alternarEsconder, apagar, criar }
}
