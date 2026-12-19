import { useCallback, useState } from 'react'

const MENSAGEM_PADRAO = 'Não foi possível concluir a ação.'

export type ResultadoAcao<A extends unknown[]> = {
  executar(...a: A): Promise<boolean>
  ocupado: boolean
  erro: string | null
  limpar(): void
}

// Envolve uma ação de `useContas().acoes` para a tela: enquanto ela roda,
// `ocupado` fica `true` (desabilita o botão); se ela lançar, guarda a
// mensagem do `Error` (ou a mensagem padrão) em `erro` e libera o botão de
// novo, sem derrubar a tela.
export function useAcao<A extends unknown[]>(fn: (...a: A) => Promise<unknown>): ResultadoAcao<A> {
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const executar = useCallback(
    async (...a: A): Promise<boolean> => {
      setOcupado(true)
      setErro(null)
      try {
        await fn(...a)
        return true
      } catch (err) {
        setErro(err instanceof Error ? err.message : MENSAGEM_PADRAO)
        return false
      } finally {
        setOcupado(false)
      }
    },
    [fn],
  )

  const limpar = useCallback(() => setErro(null), [])

  return { executar, ocupado, erro, limpar }
}
