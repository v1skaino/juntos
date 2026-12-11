import { useCallback, useEffect, useRef, useState } from 'react'
import { environment } from '@/shared/config/environment/environment'
import { useCena } from '@/shared/hooks/use-cena'
import { useSession } from '@/shared/hooks/use-session'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { driveService } from '@/shared/service/drive/service'
import type { DrivePerson, DrivePersonRole } from '@/shared/service/drive/service'

const DRIVE_URL = 'https://docs.google.com/spreadsheets/d'

const ROLE_LABELS: Record<DrivePersonRole, string> = {
  owner: 'Dono',
  writer: 'Editora',
  reader: 'Leitora',
}

export type AjustesAccessItem = {
  key: string
  label: string
  email: string
  roleLabel: string
}

type UseAjustesPage = {
  selfInitial: string
  otherInitial: string | null
  coupleName: string
  highlightInvite: boolean
  accessList: AjustesAccessItem[]
  driveUrl: string | null
  appVersion: string
  showInstallSteps: boolean
  toggleInstallSteps(): void
  handleSignOut(): Promise<void>
}

// Primeiro nome: o que aparece nos círculos e em "Lucas e Yasmin" (o resto da
// lista de acesso mostra o nome completo que o Drive devolve).
function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? ''
}

function initial(name: string): string {
  return firstName(name).charAt(0).toUpperCase()
}

export function useAjustesPage(): UseAjustesPage {
  useCena('ajustes')

  const { active } = useSpreadsheet()
  const { user, signOut } = useSession()
  const [people, setPeople] = useState<DrivePerson[] | null>(null)
  const [showInstallSteps, setShowInstallSteps] = useState(false)

  // Mesmo cuidado do `useTestePage`: `isMountedRef` evita `setState` depois
  // de desmontado, e `requestIdRef` evita que uma busca antiga sobrescreva o
  // resultado de uma mais nova.
  const isMountedRef = useRef(true)
  const requestIdRef = useRef(0)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const loadPeople = useCallback(async (): Promise<void> => {
    if (!active) return

    const requestId = ++requestIdRef.current

    try {
      const result = await driveService.listPeople(active.id)
      if (!isMountedRef.current || requestIdRef.current !== requestId) return
      setPeople(result)
    } catch {
      // Sem acesso à lista de permissões (ex.: 403): segue só com "Você",
      // sem quebrar a tela.
      if (!isMountedRef.current || requestIdRef.current !== requestId) return
      setPeople([])
    }
  }, [active])

  // `loadPeople` troca de estado de forma incondicional em algum ponto do seu
  // corpo; chamá-lo através de uma microtask (em vez de direto no corpo do
  // efeito) evita que essa troca aconteça de forma síncrona dentro do efeito.
  useEffect(() => {
    void Promise.resolve().then(loadPeople)
  }, [loadPeople])

  const self: DrivePerson | null = user
    ? (people?.find((person) => person.email === user.email) ?? {
        email: user.email,
        name: user.name,
        role: 'owner',
      })
    : null

  const others = user ? (people ?? []).filter((person) => person.email !== user.email) : []
  const other = others[0] ?? null

  const selfInitial = self ? initial(self.name) : ''
  const otherInitial = other ? initial(other.name) : null
  const coupleName = self
    ? other
      ? `${firstName(self.name)} e ${firstName(other.name)}`
      : firstName(self.name)
    : ''

  const accessList: AjustesAccessItem[] = self
    ? [
        {
          key: self.email,
          label: 'Você',
          email: self.email,
          roleLabel: ROLE_LABELS[self.role],
        },
        ...others.map((person) => ({
          key: person.email,
          label: firstName(person.name),
          email: person.email,
          roleLabel: ROLE_LABELS[person.role],
        })),
      ]
    : []

  const toggleInstallSteps = useCallback(() => {
    setShowInstallSteps((atual) => !atual)
  }, [])

  const handleSignOut = useCallback(async () => {
    await signOut()
  }, [signOut])

  return {
    selfInitial,
    otherInitial,
    coupleName,
    highlightInvite: !other,
    accessList,
    driveUrl: active ? `${DRIVE_URL}/${active.id}` : null,
    appVersion: environment.appVersion,
    showInstallSteps,
    toggleInstallSteps,
    handleSignOut,
  }
}
