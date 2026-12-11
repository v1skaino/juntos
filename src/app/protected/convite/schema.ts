import { z } from 'zod'

export const inviteSchema = z.object({
  email: z.email('Digite um e-mail válido'),
})

export type InviteFormValues = z.infer<typeof inviteSchema>
