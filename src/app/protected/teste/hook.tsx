import { useCallback, useEffect, useRef, useState } from 'react'
import { useSession } from '@/shared/hooks/use-session'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { sheetsService } from '@/shared/service/sheets/service'

type UseTestePage = {
  text: string
  setText(value: string): void
  rows: string[][]
  error: string | null
  isSaving: boolean
  isLoading: boolean
  handleSave(): Promise<void>
  handleRefresh(): Promise<void>
}

const READ_ERROR_MESSAGE = 'Não foi possível ler os dados da planilha'
const SAVE_ERROR_MESSAGE = 'Não foi possível gravar na planilha'

export function useTestePage(): UseTestePage {
  const { active } = useSpreadsheet()
  const { user } = useSession()
  const [text, setText] = useState('')
  const [rows, setRows] = useState<string[][]>([])
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  // Mesmo cuidado do `SpreadsheetProvider`: `isMountedRef` evita `setState`
  // depois de desmontado, e `requestIdRef` (cada chamada de `loadRows` ganha
  // um id sequencial) evita que uma leitura antiga, ao voltar do `await`
  // depois de uma mais nova, sobrescreva o resultado dela.
  const isMountedRef = useRef(true)
  const requestIdRef = useRef(0)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const loadRows = useCallback(async (): Promise<void> => {
    if (!active) return

    const requestId = ++requestIdRef.current
    setIsLoading(true)
    try {
      const result = await sheetsService.readRows(active.id)
      if (!isMountedRef.current || requestIdRef.current !== requestId) return

      // Mais recentes primeiro: a planilha guarda em ordem de gravação.
      setRows([...result].reverse())
    } catch (err) {
      if (!isMountedRef.current || requestIdRef.current !== requestId) return
      setError(err instanceof Error ? err.message : READ_ERROR_MESSAGE)
    } finally {
      if (isMountedRef.current && requestIdRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [active])

  // `loadRows` troca de estado (`setIsLoading`/`setRows`/`setError`) de forma
  // incondicional em algum ponto do seu corpo; chamá-lo através de uma
  // microtask (em vez de direto no corpo do efeito) evita que essa troca
  // aconteça de forma síncrona dentro do efeito.
  useEffect(() => {
    void Promise.resolve().then(loadRows)
  }, [loadRows])

  const handleSave = useCallback(async (): Promise<void> => {
    if (!active || !user) return
    if (!text.trim()) return

    setError(null)
    setIsSaving(true)
    try {
      await sheetsService.appendRow(active.id, [new Date().toISOString(), user.email, text])
      if (!isMountedRef.current) return

      setText('')
      await loadRows()
    } catch (err) {
      if (!isMountedRef.current) return
      setError(err instanceof Error ? err.message : SAVE_ERROR_MESSAGE)
    } finally {
      if (isMountedRef.current) {
        setIsSaving(false)
      }
    }
  }, [active, user, text, loadRows])

  const handleRefresh = useCallback(async (): Promise<void> => {
    setError(null)
    await loadRows()
  }, [loadRows])

  return { text, setText, rows, error, isSaving, isLoading, handleSave, handleRefresh }
}
