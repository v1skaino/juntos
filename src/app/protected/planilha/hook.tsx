import { useCallback, useState } from 'react'
import type { AppFile } from '@/shared/config/google/app-file'
import type { SpreadsheetStatus } from '@/shared/contexts/spreadsheet/types'
import { useSession } from '@/shared/hooks/use-session'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { driveService } from '@/shared/service/drive/service'
import { pickerService } from '@/shared/service/picker/service'
import { isAppSpreadsheet } from '@/shared/utils/is-app-spreadsheet'

// Mensagem fixa: é a única mostrada quando o arquivo escolhido no seletor não
// tem a marca do app.
const NOT_APP_SPREADSHEET_MESSAGE =
  'Essa planilha não foi criada pelo Junto$. Peça para quem te convidou compartilhar a planilha do app.'

type UsePlanilhaPage = {
  status: SpreadsheetStatus
  contextError: string | null
  candidates: AppFile[]
  error: string | null
  isCreating: boolean
  isOpeningShared: boolean
  handleCreate(): Promise<void>
  handleOpenShared(): Promise<void>
  handleSelect(file: AppFile): void
  handleRefresh(): Promise<void>
}

export function usePlanilhaPage(): UsePlanilhaPage {
  const { status, candidates, error: contextError, select, create, refresh } = useSpreadsheet()
  const { getAccessToken } = useSession()

  const [error, setError] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [isOpeningShared, setIsOpeningShared] = useState(false)

  const handleCreate = useCallback(async () => {
    setError(null)
    setIsCreating(true)

    try {
      await create()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar a planilha')
    } finally {
      setIsCreating(false)
    }
  }, [create])

  const handleOpenShared = useCallback(async () => {
    setError(null)
    setIsOpeningShared(true)

    try {
      const accessToken = getAccessToken()
      if (!accessToken) {
        throw new Error('Sua sessão expirou. Entre novamente para continuar.')
      }

      const fileId = await pickerService.pickSpreadsheet(accessToken)
      if (fileId === null) {
        return
      }

      const file = await driveService.getFile(fileId)
      if (!isAppSpreadsheet(file)) {
        setError(NOT_APP_SPREADSHEET_MESSAGE)
        return
      }

      select(file)
      await refresh()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível abrir a planilha compartilhada',
      )
    } finally {
      setIsOpeningShared(false)
    }
  }, [getAccessToken, select, refresh])

  return {
    status,
    contextError,
    candidates,
    error,
    isCreating,
    isOpeningShared,
    handleCreate,
    handleOpenShared,
    handleSelect: select,
    handleRefresh: refresh,
  }
}
