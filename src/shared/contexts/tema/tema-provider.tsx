import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { TEMA_PADRAO } from '@/shared/config/brand/temas'
import { temaDe } from '@/shared/domain/contas/preferencias'
import type { Tema } from '@/shared/domain/contas/types'
import { useContas } from '@/shared/hooks/use-contas'
import { useSession } from '@/shared/hooks/use-session'
import { TemaContext, type TemaContextValue } from './context'

// Põe o tema da pessoa logada em `data-tema` na raiz do documento; o
// `index.css` troca as variáveis da marca por esse atributo. Montado dentro
// de `ContasRoutes`: antes de os dados carregarem vale o Coral, e ao sair das
// rotas de contas (login, primeiro acesso, convite) o atributo some e os
// tokens padrão (Coral) voltam a valer.
export function TemaProvider({ children }: { children: ReactNode }) {
  const { dados, acoes } = useContas()
  const { user } = useSession()
  const salvo: Tema = dados && user ? temaDe(dados, user.email) : TEMA_PADRAO
  // escolha feita nesta sessão, aplicada antes de a gravação terminar
  const [escolhido, setEscolhido] = useState<Tema | null>(null)
  const tema = escolhido ?? salvo

  // `escolher` lê o tema atual por ref para não mudar de identidade a cada troca.
  const temaRef = useRef(tema)
  useEffect(() => {
    temaRef.current = tema
  }, [tema])

  useEffect(() => {
    const raiz = document.documentElement
    raiz.dataset.tema = tema
    return () => {
      delete raiz.dataset.tema
    }
  }, [tema])

  const escolher = useCallback(
    async (novo: Tema): Promise<void> => {
      const anterior = temaRef.current
      temaRef.current = novo
      setEscolhido(novo)

      try {
        await acoes.salvarTema(novo)
      } catch (erro) {
        temaRef.current = anterior
        setEscolhido(anterior)
        throw erro
      }
    },
    [acoes],
  )

  const value = useMemo<TemaContextValue>(() => ({ tema, escolher }), [tema, escolher])

  return <TemaContext.Provider value={value}>{children}</TemaContext.Provider>
}
