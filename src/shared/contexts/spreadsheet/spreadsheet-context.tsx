import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AppFile } from '@/shared/config/google/app-file'
import { SessionStatus } from '@/shared/contexts/session/types'
import { useSession } from '@/shared/hooks/use-session'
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
  const { status: sessionStatus } = useSession()

  const [status, setStatus] = useState<SpreadsheetStatus>('loading')
  const [active, setActive] = useState<AppFile | null>(null)
  const [candidates, setCandidates] = useState<AppFile[]>([])
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setStatus('loading')
    setError(null)

    try {
      const files = await driveService.findAppFiles()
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

      setStatus('ready')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar a planilha')
      setStatus('error')
    }
  }, [])

  // Carrega ao montar. O `load` troca de estado (`setStatus`/`setError`)
  // logo na primeira linha; chamá-lo através de uma microtask (em vez de
  // direto no corpo do efeito) evita que essa troca aconteça de forma
  // síncrona dentro do efeito.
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

  const select = useCallback((file: AppFile) => {
    rememberActiveSpreadsheet(file.id)
    setActive(file)
  }, [])

  const create = useCallback(async () => {
    setError(null)

    try {
      const file = await driveService.createAppSpreadsheet()
      rememberActiveSpreadsheet(file.id)
      setActive(file)
      setCandidates((previous) => [...previous, file])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar a planilha')
      throw err
    }
  }, [])

  const refresh = useCallback(() => load(), [load])

  const value = useMemo<SpreadsheetContextValue>(
    () => ({ status, active, candidates, error, select, create, refresh }),
    [status, active, candidates, error, select, create, refresh],
  )

  return <SpreadsheetContext.Provider value={value}>{children}</SpreadsheetContext.Provider>
}

export { SpreadsheetProvider }
