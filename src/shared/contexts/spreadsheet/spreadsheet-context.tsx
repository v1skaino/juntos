import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AppFile } from '@/shared/config/google/app-file'
import { SessionStatus } from '@/shared/contexts/session/types'
import { useSession } from '@/shared/hooks/use-session'
import { migrarParaV2 } from '@/shared/service/contas/migracao'
import { driveService } from '@/shared/service/drive/service'
import { resolveActiveSpreadsheet } from '@/shared/utils/resolve-active-spreadsheet'
import { safeStorage } from '@/shared/utils/safe-storage'
import { SpreadsheetContext } from './context'
import type { SpreadsheetContextValue, SpreadsheetStatus } from './types'

// Chave usada para lembrar qual planilha marcada o usuário escolheu, quando
// há mais de uma no Drive.
const ACTIVE_SPREADSHEET_KEY = 'junto:active-spreadsheet'

type SpreadsheetProviderProps = {
  children: ReactNode
}

// `safeStorage` já nunca lança (ele mesmo engole os erros do
// `localStorage`), mas essa chamada roda de qualquer forma dentro de um
// `try/catch` próprio: se algo ainda assim vier a lançar, a planilha ativa
// continua sendo atualizada no estado em memória de qualquer jeito — lembrar
// a escolha é um "a mais", nunca um bloqueio.
function rememberActiveSpreadsheet(id: string): void {
  try {
    safeStorage.set(ACTIVE_SPREADSHEET_KEY, id)
  } catch (err) {
    console.warn('Não foi possível lembrar a planilha ativa', err)
  }
}

function readRememberedSpreadsheetId(): string | null {
  try {
    return safeStorage.get(ACTIVE_SPREADSHEET_KEY)
  } catch (err) {
    console.warn('Não foi possível ler a planilha lembrada', err)
    return null
  }
}

function SpreadsheetProvider({ children }: SpreadsheetProviderProps) {
  const { status: sessionStatus, user } = useSession()

  const [status, setStatus] = useState<SpreadsheetStatus>('loading')
  const [active, setActive] = useState<AppFile | null>(null)
  const [candidates, setCandidates] = useState<AppFile[]>([])
  const [error, setError] = useState<string | null>(null)

  // Enquanto `false`, ainda não houve nenhuma resolução (nem sucesso nem
  // erro): uma recarga mostra `loading` porque não há nada para mostrar
  // ainda. Depois da primeira resolução, uma recarga (reconectar, `refresh`)
  // atualiza os dados em segundo plano sem voltar `status` para `loading` —
  // assim as rotas protegidas continuam de pé (não trocam a tela atual pelo
  // loader de tela cheia) e `active` continua com o valor anterior até a
  // recarga terminar.
  const hasResolvedRef = useRef(false)

  // Cada chamada a `load` ganha um id sequencial. Se uma chamada mais nova
  // começar antes de uma mais velha terminar, a mais velha, ao voltar do
  // `await`, percebe que não é mais a "atual" e não aplica seu resultado —
  // evita que uma resposta antiga sobrescreva uma mais nova.
  const requestIdRef = useRef(0)

  // Marca quando o provider desmontou, para a mesma checagem acima também
  // evitar atualizar o estado depois de desmontado (cuidado extra: hoje o
  // React não acusa mais isso como erro, mas chamar `setState` depois da
  // desmontagem não tem efeito útil e não deveria acontecer de qualquer
  // forma).
  const isMountedRef = useRef(true)
  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current

    if (!hasResolvedRef.current) {
      setStatus('loading')
    }

    try {
      const files = await driveService.findAppFiles()
      if (!isMountedRef.current || requestIdRef.current !== requestId) {
        return
      }

      const rememberedId = readRememberedSpreadsheetId()
      const resolution = resolveActiveSpreadsheet(files, rememberedId)

      if (resolution.kind === 'none') {
        setActive(null)
        setCandidates([])
      } else if (resolution.kind === 'single') {
        setActive(resolution.file)
        setCandidates(files)
      } else {
        setActive(null)
        setCandidates(resolution.files)
      }

      setError(null)
      setStatus('ready')
      hasResolvedRef.current = true
    } catch (err) {
      if (!isMountedRef.current || requestIdRef.current !== requestId) {
        return
      }

      setError(err instanceof Error ? err.message : 'Não foi possível carregar a planilha')
      setStatus('error')
      hasResolvedRef.current = true
    }
  }, [])

  // Carrega ao montar. O `load` troca de estado (`setStatus`/`setError`) de
  // forma incondicional em algum ponto do seu corpo; chamá-lo através de uma
  // microtask (em vez de direto no corpo do efeito) evita que essa troca
  // aconteça de forma síncrona dentro do efeito.
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])

  // E também sempre que a sessão volta a `SignedIn` (ex.: depois de
  // reconectar com uma sessão expirada).
  const previousSessionStatusRef = useRef(sessionStatus)
  useEffect(() => {
    const previousStatus = previousSessionStatusRef.current
    previousSessionStatusRef.current = sessionStatus

    if (previousStatus !== SessionStatus.SignedIn && sessionStatus === SessionStatus.SignedIn) {
      void Promise.resolve().then(load)
    }
  }, [sessionStatus, load])

  const select = useCallback(
    (file: AppFile) => {
      rememberActiveSpreadsheet(file.id)
      setActive(file)

      // Planilha ainda na v1 (criada antes das abas de regras/eventos):
      // migra para v2 em segundo plano, sem bloquear a ativação — a tela
      // usa a planilha normalmente enquanto isso (as abas que faltam só
      // importam para quem já lê/grava regras e eventos, Tarefas futuras).
      if (file.appProperties?.schemaVersion === '1') {
        void migrarParaV2(file.id, new Date().toISOString(), user?.email ?? 'junto').catch(
          (err) => {
            console.warn('Não foi possível migrar a planilha para a v2', err)
          },
        )
      }
    },
    [user],
  )

  // Não grava erro de criação no `error` do contexto: esse campo é só para
  // falhas de carregamento (`load`). Quem chama `create` (o hook da página)
  // é responsável por tratar e mostrar o próprio erro da ação, perto do
  // botão que a disparou — por isso aqui só repassa.
  const create = useCallback(async () => {
    const file = await driveService.createAppSpreadsheet()
    rememberActiveSpreadsheet(file.id)
    setActive(file)
    setCandidates((previous) => [...previous, file])
  }, [])

  const refresh = useCallback(() => load(), [load])

  const value = useMemo<SpreadsheetContextValue>(
    () => ({ status, active, candidates, error, select, create, refresh }),
    [status, active, candidates, error, select, create, refresh],
  )

  return <SpreadsheetContext.Provider value={value}>{children}</SpreadsheetContext.Provider>
}

export { SpreadsheetProvider }
