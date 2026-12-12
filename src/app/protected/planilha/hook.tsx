import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { AppFile } from '@/shared/config/google/app-file'
import type { SpreadsheetStatus } from '@/shared/contexts/spreadsheet/types'
import { useSession } from '@/shared/hooks/use-session'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { driveService } from '@/shared/service/drive/service'
import { pickerService } from '@/shared/service/picker/service'
import { isAppSpreadsheet } from '@/shared/utils/is-app-spreadsheet'

// Mensagem fixa: é a única mostrada quando o arquivo escolhido no seletor não
// tem a marca do app. A tela trata essa recusa como um estado próprio
// (`isRefused`), com um convite para escolher outra planilha em vez do erro
// genérico.
const NOT_APP_SPREADSHEET_MESSAGE =
  'Essa planilha não foi criada pelo Junto$. Peça para quem te convidou compartilhar a planilha do app.'

function firstWord(name: string | undefined): string {
  return name?.trim().split(/\s+/)[0] ?? ''
}

type UsePlanilhaPage = {
  status: SpreadsheetStatus
  contextError: string | null
  candidates: AppFile[]
  error: string | null
  isRefused: boolean
  isCreating: boolean
  isOpeningShared: boolean
  firstName: string
  handleCreate(): Promise<void>
  handleOpenShared(): Promise<void>
  handleSelect(file: AppFile): void
  handleRefresh(): Promise<void>
}

export function usePlanilhaPage(): UsePlanilhaPage {
  const { status, candidates, error: contextError, select, create, refresh } = useSpreadsheet()
  const { user, getAccessToken } = useSession()
  const navigate = useNavigate()

  const [error, setError] = useState<string | null>(null)
  const [isRefused, setIsRefused] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [isOpeningShared, setIsOpeningShared] = useState(false)

  const firstName = useMemo(() => firstWord(user?.name), [user?.name])

  const handleCreate = useCallback(async () => {
    setError(null)
    setIsRefused(false)
    setIsCreating(true)

    try {
      await create()
      // Contrato com a tela de convite: ela aparece logo depois de criar a
      // planilha (e, só nesse caso, esconde o botão de voltar).
      navigate('/convite', { state: { aposCriar: true } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar a planilha')
    } finally {
      setIsCreating(false)
    }
  }, [create, navigate])

  const handleOpenShared = useCallback(async () => {
    setError(null)
    setIsRefused(false)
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
        setIsRefused(true)
        return
      }

      await select(file)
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
    isRefused,
    isCreating,
    isOpeningShared,
    firstName,
    handleCreate,
    handleOpenShared,
    handleSelect: select,
    handleRefresh: refresh,
  }
}
