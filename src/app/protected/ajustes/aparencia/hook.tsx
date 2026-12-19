import { useCallback, useState } from 'react'
import { ORDEM_DOS_TEMAS, TEMAS, type DefinicaoTema } from '@/shared/config/brand/temas'
import type { Tema } from '@/shared/domain/contas/types'
import { useCena } from '@/shared/hooks/use-cena'
import { useTema } from '@/shared/hooks/use-tema'

const MENSAGEM_PADRAO = 'Não deu para salvar o tema. Tente de novo.'

export type OpcaoDeTema = DefinicaoTema & {
  id: Tema
  atual: boolean
}

type UseAparenciaPage = {
  temas: OpcaoDeTema[]
  // tema cuja gravação está em andamento (os botões ficam travados até acabar)
  salvando: Tema | null
  // erro da última escolha, mostrado logo abaixo do tema tocado
  erro: { tema: Tema; mensagem: string } | null
  escolherTema(tema: Tema): Promise<void>
}

export function useAparenciaPage(): UseAparenciaPage {
  useCena('topo')

  const { tema, escolher } = useTema()
  const [salvando, setSalvando] = useState<Tema | null>(null)
  const [erro, setErro] = useState<UseAparenciaPage['erro']>(null)

  const escolherTema = useCallback(
    async (novo: Tema): Promise<void> => {
      if (novo === tema || salvando) return

      setErro(null)
      setSalvando(novo)

      try {
        await escolher(novo)
      } catch (falha) {
        const mensagem = falha instanceof Error && falha.message ? falha.message : MENSAGEM_PADRAO
        setErro({ tema: novo, mensagem })
      } finally {
        setSalvando(null)
      }
    },
    [tema, salvando, escolher],
  )

  const temas = ORDEM_DOS_TEMAS.map((id) => ({ id, ...TEMAS[id], atual: id === tema }))

  return { temas, salvando, erro, escolherTema }
}
