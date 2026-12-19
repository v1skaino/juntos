import { useCallback, useEffect, useRef, useState } from 'react'
import { environment } from '@/shared/config/environment/environment'
import type { AppFile } from '@/shared/config/google/app-file'
import { useCena } from '@/shared/hooks/use-cena'
import { useInstalacaoPrompt } from '@/shared/hooks/use-instalacao-prompt'
import { useSession } from '@/shared/hooks/use-session'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { driveService } from '@/shared/service/drive/service'
import type { DrivePerson, DrivePersonRole } from '@/shared/service/drive/service'
import { detectarInstalacao } from '@/shared/utils/plataforma-instalacao'

const DRIVE_URL = 'https://docs.google.com/spreadsheets/d'

const PASSOS_IOS_SAFARI = [
  'Toque no ícone de compartilhar (o quadrado com a seta para cima) na barra do Safari.',
  'Role as opções e toque em "Adicionar à Tela de Início".',
  'Toque em "Adicionar" no canto superior direito.',
]

const PASSOS_IOS_OUTRO = [
  'Toque no ícone de compartilhar ao lado da barra de endereço.',
  'Role as opções e toque em "Adicionar à Tela de Início".',
  'Toque em "Adicionar".',
]

const PASSOS_ANDROID = [
  'Toque no menu ⋮ do Chrome, no canto superior direito.',
  'Toque em "Instalar app" (ou "Adicionar à tela inicial").',
  'Confirme em "Instalar".',
]

export type InstallInfo =
  | { kind: 'hidden' }
  | { kind: 'steps'; steps: string[] }
  | { kind: 'button'; install(): Promise<void> }

// iPadOS se identifica como "Macintosh" (modo desktop do Safari) mas tem
// tela de toque: mesmo critério do `isStandaloneDisplay` de
// `google-identity.ts`, repetido aqui porque é um detalhe só desta tela.
function isStandaloneDisplay(): boolean {
  const navigatorStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone
  if (navigatorStandalone === true) return true

  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(display-mode: standalone)').matches
    : false
}

const ROLE_LABELS: Record<DrivePersonRole, string> = {
  owner: 'Dono',
  writer: 'Editora',
  reader: 'Leitora',
}

export type AjustesAccessItem = {
  key: string
  label: string
  email: string
  // `undefined` quando não dá para saber o papel de quem está logado (sem a
  // lista de permissões e sem a planilha ativa para checar `ownedByMe`): a
  // tela omite o selo em vez de arriscar um palpite.
  roleLabel: string | undefined
}

// Sem a lista de permissões (ex.: 403), usa `ownedByMe` da planilha ativa
// para saber se quem está logado é o dono ou só colaborador; sem planilha
// ativa não há como saber, então omite o selo.
function resolveFallbackRoleLabel(active: AppFile | null): string | undefined {
  if (!active) return undefined
  return active.ownedByMe ? ROLE_LABELS.owner : ROLE_LABELS.writer
}

type UseAjustesPage = {
  selfInitial: string
  otherInitial: string | null
  coupleName: string
  highlightInvite: boolean
  accessList: AjustesAccessItem[]
  driveUrl: string | null
  appVersion: string
  installInfo: InstallInfo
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
  const { evento: promptInstalacao, appInstalado } = useInstalacaoPrompt()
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

  const selfPerson: DrivePerson | null = user
    ? (people?.find((person) => person.email === user.email) ?? null)
    : null
  const selfName = selfPerson?.name ?? user?.name ?? ''
  const selfEmail = selfPerson?.email ?? user?.email ?? ''
  const selfRoleLabel = selfPerson ? ROLE_LABELS[selfPerson.role] : resolveFallbackRoleLabel(active)

  const others = user ? (people ?? []).filter((person) => person.email !== user.email) : []
  const other = others[0] ?? null

  const selfInitial = selfName ? initial(selfName) : ''
  const otherInitial = other ? initial(other.name) : null
  const coupleName = selfName
    ? other
      ? `${firstName(selfName)} e ${firstName(other.name)}`
      : firstName(selfName)
    : ''

  const accessList: AjustesAccessItem[] = user
    ? [
        {
          key: selfEmail,
          label: 'Você',
          email: selfEmail,
          roleLabel: selfRoleLabel,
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

  const instalarApp = useCallback(async () => {
    if (!promptInstalacao) return
    await promptInstalacao.prompt()
  }, [promptInstalacao])

  const plataforma = detectarInstalacao({
    userAgent: window.navigator.userAgent,
    maxTouchPoints: window.navigator.maxTouchPoints,
    standalone: isStandaloneDisplay() || appInstalado,
  })

  let installInfo: InstallInfo
  if (plataforma === 'instalado' || plataforma === 'computador') {
    installInfo = { kind: 'hidden' }
  } else if (plataforma === 'android' && promptInstalacao) {
    installInfo = { kind: 'button', install: instalarApp }
  } else {
    const steps =
      plataforma === 'ios-safari'
        ? PASSOS_IOS_SAFARI
        : plataforma === 'ios-outro'
          ? PASSOS_IOS_OUTRO
          : PASSOS_ANDROID
    installInfo = { kind: 'steps', steps }
  }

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
    installInfo,
    showInstallSteps,
    toggleInstallSteps,
    handleSignOut,
  }
}
