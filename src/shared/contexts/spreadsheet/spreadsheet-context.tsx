import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { APP_MARK } from '@/shared/config/google/app-file'
import type { AppFile } from '@/shared/config/google/app-file'
import { SessionStatus } from '@/shared/contexts/session/types'
import { useSession } from '@/shared/hooks/use-session'
import { migrarParaV2 } from '@/shared/service/contas/migracao'
import { driveService } from '@/shared/service/drive/service'
import { hojeLocal } from '@/shared/utils/hoje-local'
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

// Garante a estrutura v2 (abas, cabeçalhos, config, categorias) antes de a
// planilha ser considerada ativa. `migrarParaV2` só grava `schemaVersion`
// '2' no Drive depois de garantir tudo (ver `migracao.ts` e
// `driveService.createAppSpreadsheet`), então essa marca é um sinal
// confiável de "estrutura completa, nada a fazer" — evita rodar a
// garantia/migração de novo em toda seleção da mesma planilha já pronta.
async function garantirPlanilhaAtiva(file: AppFile, criadoPor: string): Promise<AppFile> {
  if (file.appProperties?.schemaVersion === APP_MARK.schemaVersion) {
    return file
  }

  await migrarParaV2(file.id, hojeLocal(), criadoPor)

  return {
    ...file,
    appProperties: { ...file.appProperties, schemaVersion: APP_MARK.schemaVersion },
  }
}

function SpreadsheetProvider({ children }: SpreadsheetProviderProps) {
  const { status: sessionStatus, user } = useSession()

  const [status, setStatus] = useState<SpreadsheetStatus>('loading')
  const [active, setActive] = useState<AppFile | null>(null)
  const [candidates, setCandidates] = useState<AppFile[]>([])
  const [error, setError] = useState<string | null>(null)

  // Lido de dentro dos callbacks via ref (não como dependência direta) para
  // eles não precisarem ser recriados a cada render quando o e-mail muda.
  const criadoPorRef = useRef(user?.email ?? 'junto')
  useEffect(() => {
    criadoPorRef.current = user?.email ?? 'junto'
  }, [user])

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
        // A planilha só é considerada ativa — e o provider só reporta
        // `ready` — depois de garantir a estrutura v2: nenhum dado é usado
        // antes da migração terminar. Erro aqui cai no `catch` abaixo
        // (status `error`); tentar de novo é chamar `refresh`.
        const planilhaAtiva = await garantirPlanilhaAtiva(resolution.file, criadoPorRef.current)
        if (!isMountedRef.current || requestIdRef.current !== requestId) {
          return
        }
        setActive(planilhaAtiva)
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

  const select = useCallback(async (file: AppFile) => {
    rememberActiveSpreadsheet(file.id)

    // Mesmo id de pedido do `load`: uma escolha mais nova (outra chamada a
    // `select`, ou uma recarga) invalida o resultado de uma escolha mais
    // velha que ainda esteja migrando — evita que ela sobrescreva o que já
    // ficou ativo depois dela (ex.: trocar de planilha duas vezes rápido).
    const requestId = ++requestIdRef.current

    try {
      // Mesma garantia do `load`: a planilha escolhida só vira `active`
      // depois de ter estrutura v2 completa.
      const planilhaAtiva = await garantirPlanilhaAtiva(file, criadoPorRef.current)
      if (!isMountedRef.current || requestIdRef.current !== requestId) return

      setActive(planilhaAtiva)
      setError(null)
      setStatus('ready')
    } catch (err) {
      if (!isMountedRef.current || requestIdRef.current !== requestId) return

      setError(
        err instanceof Error ? err.message : 'Não foi possível preparar a planilha selecionada',
      )
      setStatus('error')
    }
  }, [])

  // Guarda de chamada em andamento: uma segunda chamada a `create()` feita
  // enquanto a primeira ainda não terminou devolve a MESMA promise (não só
  // um botão desabilitado) — nunca cria duas planilhas por um duplo clique
  // ou corrida de efeitos.
  const criacaoEmAndamentoRef = useRef<Promise<void> | null>(null)

  // Não grava erro de criação no `error` do contexto: esse campo é só para
  // falhas de carregamento (`load`). Quem chama `create` (o hook da página)
  // é responsável por tratar e mostrar o próprio erro da ação, perto do
  // botão que a disparou — por isso aqui só repassa (nenhum `catch` nesta
  // função).
  const create = useCallback((): Promise<void> => {
    if (criacaoEmAndamentoRef.current) {
      return criacaoEmAndamentoRef.current
    }

    const promise = (async () => {
      // Confere de novo, bem antes de criar: se já existe uma planilha
      // marcada do usuário no Drive (ex.: criada numa aba/dispositivo
      // concorrente), ativa ela em vez de criar outra.
      const existentes = await driveService.findAppFiles()
      const minhaExistente = existentes.find((candidata) => candidata.ownedByMe)

      const file = minhaExistente
        ? await garantirPlanilhaAtiva(minhaExistente, criadoPorRef.current)
        : await driveService.createAppSpreadsheet(hojeLocal(), criadoPorRef.current)

      rememberActiveSpreadsheet(file.id)
      setActive(file)
      setCandidates((previous) =>
        previous.some((candidata) => candidata.id === file.id) ? previous : [...previous, file],
      )
    })()

    criacaoEmAndamentoRef.current = promise
    // `.finally()` só limpa a guarda; o erro de verdade continua saindo pela
    // `promise` original devolvida abaixo — por isso essa 2ª cadeia (que o
    // `.finally` encadeia) tem seu próprio `.catch` vazio, só para não
    // sobrar uma rejeição sem handler quando `create()` falha.
    promise
      .finally(() => {
        criacaoEmAndamentoRef.current = null
      })
      .catch(() => undefined)

    return promise
  }, [])

  const refresh = useCallback(() => load(), [load])

  const value = useMemo<SpreadsheetContextValue>(
    () => ({ status, active, candidates, error, select, create, refresh }),
    [status, active, candidates, error, select, create, refresh],
  )

  return <SpreadsheetContext.Provider value={value}>{children}</SpreadsheetContext.Provider>
}

export { SpreadsheetProvider }
