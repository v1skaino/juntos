import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { environment } from '@/shared/config/environment/environment'
import type { AppFile } from '@/shared/config/google/app-file'
import { ContasContext } from '@/shared/contexts/contas/context'
import { useCena } from '@/shared/hooks/use-cena'
import { useInstalacaoPrompt } from '@/shared/hooks/use-instalacao-prompt'
import { parceiroDoCasal, primeiroNome } from '@/shared/hooks/use-pessoas-do-casal'
import { useSession } from '@/shared/hooks/use-session'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { driveService } from '@/shared/service/drive/service'
import type { DrivePerson, DrivePersonRole } from '@/shared/service/drive/service'
import { consumirInstalacao } from '@/shared/service/pwa/instalacao-prompt'
import { isStandaloneDisplay } from '@/shared/utils/is-standalone-display'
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

// Rótulos neutros (servem para qualquer pessoa).
const ROLE_LABELS: Record<DrivePersonRole, string> = {
  owner: 'Dono',
  writer: 'Pode editar',
  reader: 'Só leitura',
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

// Inicial do primeiro nome (o mesmo de `primeiroNome`, que usa o começo do
// e-mail quando o Drive não devolve nome).
function initial(name: string, email: string): string {
  return primeiroNome(name, email).charAt(0).toUpperCase()
}

export function useAjustesPage(): UseAjustesPage {
  useCena('ajustes')

  const { active } = useSpreadsheet()
  const { user, signOut } = useSession()
  const { evento: promptInstalacao, appInstalado } = useInstalacaoPrompt()
  // Os Ajustes ficam dentro das contas, mas funcionam sem elas (só pelo Drive).
  const dados = useContext(ContasContext)?.dados ?? null
  const [people, setPeople] = useState<DrivePerson[] | null>(null)
  const [showInstallSteps, setShowInstallSteps] = useState(false)

  // `isMountedRef` evita `setState` depois de desmontado, e `requestIdRef`
  // evita que uma busca antiga sobrescreva o resultado de uma mais nova.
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
  // Com 3+ pessoas na planilha (ex.: alguém só com leitura), o par do casal é
  // quem mais aparece nos dados — o mesmo critério de `usePessoasDoCasal`.
  const otherEmail = user
    ? parceiroDoCasal(
        others.map((person) => person.email),
        user.email,
        dados,
      )
    : undefined
  const other = others.find((person) => person.email === otherEmail) ?? null

  const selfFirstName = selfName ? primeiroNome(selfName, selfEmail) : ''
  const selfInitial = selfName ? initial(selfName, selfEmail) : ''
  const otherInitial = other ? initial(other.name, other.email) : null
  const coupleName = selfFirstName
    ? other
      ? `${selfFirstName} e ${primeiroNome(other.name, other.email)}`
      : selfFirstName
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
          label: primeiroNome(person.name, person.email),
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
    try {
      await promptInstalacao.prompt()
    } finally {
      // O evento só serve para uma chamada de `prompt()` — aceita ou
      // recusada, ele vira no-op depois. Descarta sempre, senão um segundo
      // toque no botão (que continuaria aparecendo) não faria mais nada.
      consumirInstalacao()
    }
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
