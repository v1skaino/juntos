import { zodResolver } from '@hookform/resolvers/zod'
import { useCallback, useState } from 'react'
import type { BaseSyntheticEvent } from 'react'
import { useForm } from 'react-hook-form'
import type { UseFormRegister } from 'react-hook-form'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { driveService } from '@/shared/service/drive/service'
import { resolveShareErrorMessage } from '@/shared/utils/resolve-share-error-message'
import { inviteSchema } from './schema'
import type { InviteFormValues } from './schema'

const NO_SPREADSHEET_MESSAGE = 'Nenhuma planilha ativa para compartilhar'

type UseConvitePage = {
  register: UseFormRegister<InviteFormValues>
  onSubmit(event?: BaseSyntheticEvent): Promise<void>
  emailError: string | undefined
  submitError: string | null
  successMessage: string | null
  isSubmitting: boolean
}

export function useConvitePage(): UseConvitePage {
  const { active } = useSpreadsheet()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InviteFormValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: '' },
  })

  const submit = useCallback(
    async (data: InviteFormValues) => {
      setSubmitError(null)
      setSuccessMessage(null)

      if (!active) {
        setSubmitError(NO_SPREADSHEET_MESSAGE)
        return
      }

      try {
        await driveService.shareWith(active.id, data.email)
        setSuccessMessage(`Convite enviado para ${data.email}`)
        reset()
      } catch (err) {
        setSubmitError(resolveShareErrorMessage(err))
      }
    },
    [active, reset],
  )

  const onSubmit = useCallback(
    (event?: BaseSyntheticEvent) => handleSubmit(submit)(event),
    [handleSubmit, submit],
  )

  return {
    register,
    onSubmit,
    emailError: errors.email?.message,
    submitError,
    successMessage,
    isSubmitting,
  }
}
