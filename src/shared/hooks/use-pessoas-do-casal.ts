import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { SessionContext } from '@/shared/contexts/session/context'
import { SpreadsheetContext } from '@/shared/contexts/spreadsheet/context'
import type { DadosContas } from '@/shared/domain/contas/types'
import { driveService, type DrivePerson } from '@/shared/service/drive/service'

export type PessoaDoCasal = {
  email: string
  /** Primeiro nome (ex.: "Lucas"), pronto para mostrar. */
  nome: string
}

// Lista de acesso por planilha, buscada uma vez por sessão do app: o Resumo
// é a tela inicial e monta de novo a cada volta, sem precisar ir ao Drive
// toda vez. Falha não fica guardada (tenta de novo na próxima montagem).
const acessoPorPlanilha = new Map<string, Promise<DrivePerson[]>>()

function listarAcesso(fileId: string): Promise<DrivePerson[]> {
  const guardado = acessoPorPlanilha.get(fileId)
  if (guardado) return guardado
  const busca = driveService.listPeople(fileId).catch((erro: unknown) => {
    acessoPorPlanilha.delete(fileId)
    throw erro
  })
  acessoPorPlanilha.set(fileId, busca)
  return busca
}

/** Só para testes: esquece a lista de acesso guardada. */
export function esquecerAcessoDoCasal(): void {
  acessoPorPlanilha.clear()
}

// Primeiro nome de um nome completo; se o "nome" é um e-mail (ou está vazio),
// usa o começo do e-mail com a primeira letra maiúscula ("lucas.v@x.com" →
// "Lucas").
export function primeiroNome(nome: string, email: string): string {
  const limpo = nome.trim()
  if (limpo && !limpo.includes('@')) return limpo.split(/\s+/)[0] ?? limpo
  const local = (email || limpo).split('@')[0]?.split(/[._+-]/)[0] ?? ''
  return local.charAt(0).toUpperCase() + local.slice(1)
}

// Nome curto de quem aparece num dono ou num "Emprestado para": 'junto' →
// "junto$"; id de `Pessoa` de fora → o nome dela; e-mail do casal → o
// primeiro nome (de `usePessoasDoCasal`); outro e-mail → o começo dele.
export function nomeDeQuem(id: string, casal: PessoaDoCasal[], dados: DadosContas | null): string {
  if (id === 'junto') return 'junto$'
  const deFora = dados?.pessoas.find((p) => p.id === id)
  if (deFora) return deFora.nome
  return casal.find((p) => p.email === id)?.nome ?? primeiroNome('', id)
}

// Quantas vezes cada e-mail (fora o de quem está logado) aparece nos dados
// como dono, credor, quem pagou, quem criou ou dono de preferência (nunca uma
// `Pessoa` de fora nem 'junto').
function vezesNosDados(dados: DadosContas | null, eu: string): Map<string, number> {
  const contagem = new Map<string, number>()
  if (!dados) return contagem
  const deFora = new Set(dados.pessoas.map((p) => p.id))
  const contar = (email: string | undefined) => {
    if (!email || !email.includes('@') || email === eu || deFora.has(email)) return
    contagem.set(email, (contagem.get(email) ?? 0) + 1)
  }

  for (const lista of [
    dados.cartoes,
    dados.contas,
    dados.entradas,
    dados.recebimentos,
    dados.empresas,
  ]) {
    for (const item of lista) {
      contar(item.dono)
      contar(item.criadoPor)
    }
  }
  for (const m of dados.movimentosDivida) {
    contar(m.credor)
    contar(m.pessoaId)
    contar(m.criadoPor)
  }
  for (const p of dados.pagamentos) {
    contar(p.quem)
    contar(p.criadoPor)
  }
  for (const p of dados.preferencias) contar(p.email)
  return contagem
}

// E-mail do outro do casal. `doDrive` são os e-mails da lista de acesso da
// planilha (vazia quando não deu para ler): com um só além de quem está
// logado, é ele; com dois ou mais (ex.: alguém só com leitura), é o que mais
// aparece nos dados (empate ou nada nos dados → o primeiro da lista). Sem a
// lista, é o e-mail que mais aparece nos dados.
export function parceiroDoCasal(
  doDrive: string[],
  eu: string,
  dados: DadosContas | null,
): string | undefined {
  const contagem = vezesNosDados(dados, eu)
  const candidatos = doDrive.filter((email) => email && email !== eu)
  const lista = candidatos.length > 0 ? candidatos : [...contagem.keys()]

  let melhor: string | undefined
  let maior = -1
  for (const email of lista) {
    const vezes = contagem.get(email) ?? 0
    if (vezes > maior) {
      melhor = email
      maior = vezes
    }
  }
  return melhor
}

// As pessoas do casal (quem está logado primeiro): o outro vem da lista de
// acesso da planilha (quando dá para ler) ou, sem ela, dos e-mails que
// aparecem nos dados (ver `parceiroDoCasal`). Nome: o do Google (primeiro nome) ou o começo do
// e-mail. Funciona fora do `SpreadsheetProvider` (só pelos dados).
export function usePessoasDoCasal(dados: DadosContas | null): PessoaDoCasal[] {
  const user = useContext(SessionContext)?.user ?? null
  const fileId = useContext(SpreadsheetContext)?.active?.id ?? null
  const [acesso, setAcesso] = useState<{ fileId: string; pessoas: DrivePerson[] } | null>(null)

  useEffect(() => {
    if (!fileId) return
    let ativo = true
    listarAcesso(fileId).then(
      (pessoas) => {
        if (ativo) setAcesso({ fileId, pessoas })
      },
      () => {
        // Sem a lista de acesso (ex.: 403): fica só com os dados.
      },
    )
    return () => {
      ativo = false
    }
  }, [fileId])

  return useMemo(() => {
    if (!user) return []
    const pessoasDoDrive = acesso && acesso.fileId === fileId ? acesso.pessoas : []
    const nomeNoDrive = (email: string) => pessoasDoDrive.find((p) => p.email === email)?.name ?? ''

    const eu: PessoaDoCasal = {
      email: user.email,
      nome: primeiroNome(nomeNoDrive(user.email) || user.name, user.email),
    }
    const outroEmail = parceiroDoCasal(
      pessoasDoDrive.map((p) => p.email),
      user.email,
      dados,
    )

    return outroEmail
      ? [eu, { email: outroEmail, nome: primeiroNome(nomeNoDrive(outroEmail), outroEmail) }]
      : [eu]
  }, [user, acesso, fileId, dados])
}

// Nome curto de qualquer dono, credor ou pessoa de uma dívida, pronto para a
// tela: `nomeDeQuem` com as pessoas de `usePessoasDoCasal(dados)`. Um lugar
// só para todas as telas mostrarem o mesmo nome (ex.: "Yasmin", do Drive, e
// não o começo do e-mail dela).
export function useNomeDe(dados: DadosContas | null): (id: string) => string {
  const casal = usePessoasDoCasal(dados)
  return useCallback((id: string) => nomeDeQuem(id, casal, dados), [casal, dados])
}
