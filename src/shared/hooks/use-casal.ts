import { useContext, useEffect, useMemo, useState } from 'react'
import { SpreadsheetContext } from '@/shared/contexts/spreadsheet/context'
import type { DadosContas } from '@/shared/domain/contas/types'
import { useContas } from '@/shared/hooks/use-contas'
import { useSession } from '@/shared/hooks/use-session'
import { driveService, type DrivePerson } from '@/shared/service/drive/service'

export type MembroDoCasal = {
  email: string
  /** Primeiro nome (ex.: "Lucas"), para as pílulas e textos. */
  nome: string
}

// Quem tem acesso à planilha, buscado uma vez por planilha (as telas de
// lançamento abrem e fecham toda hora; não precisa ir ao Drive de novo).
const pessoasPorPlanilha = new Map<string, Promise<DrivePerson[]>>()

function pessoasDaPlanilha(fileId: string): Promise<DrivePerson[]> {
  let pedido = pessoasPorPlanilha.get(fileId)
  if (!pedido) {
    pedido = driveService.listPeople(fileId).catch(() => {
      pessoasPorPlanilha.delete(fileId)
      return []
    })
    pessoasPorPlanilha.set(fileId, pedido)
  }
  return pedido
}

function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? ''
}

// Sem nome conhecido, o começo do e-mail com a primeira letra maiúscula.
function nomeDoEmail(email: string): string {
  const antes = email.split('@')[0] ?? email
  const palavra = antes.split(/[._-]/)[0] || antes
  return palavra.charAt(0).toUpperCase() + palavra.slice(1)
}

// E-mails do casal que aparecem nos próprios dados (quem criou, donos,
// preferências): servem quando a lista de acesso do Drive não está à mão.
function emailsNosDados(dados: DadosContas | null): string[] {
  if (!dados) return []
  const idsDePessoas = new Set(dados.pessoas.map((p) => p.id))
  const emails = new Set<string>()
  const anotar = (valor: string | undefined) => {
    if (valor && valor.includes('@') && !idsDePessoas.has(valor)) emails.add(valor)
  }
  dados.preferencias.forEach((p) => anotar(p.email))
  dados.cartoes.forEach((c) => {
    anotar(c.criadoPor)
    anotar(c.dono)
  })
  dados.contas.forEach((c) => {
    anotar(c.criadoPor)
    anotar(c.dono)
    anotar(c.emprestadoPara)
  })
  dados.entradas.forEach((e) => {
    anotar(e.criadoPor)
    anotar(e.dono)
  })
  return [...emails]
}

// As pessoas do casal (quem está usando primeiro, depois o outro), com o
// primeiro nome. Vem da lista de acesso da planilha (Drive) quando dá, e dos
// e-mails já gravados nos dados; antes do convite ser aceito, só "você".
export function useCasal(): MembroDoCasal[] {
  const { user } = useSession()
  const { dados } = useContas()
  const planilha = useContext(SpreadsheetContext)
  const fileId = planilha?.active?.id ?? null
  const [doDrive, setDoDrive] = useState<DrivePerson[]>([])

  useEffect(() => {
    if (!fileId) return
    let vivo = true
    void pessoasDaPlanilha(fileId).then((pessoas) => {
      if (vivo) setDoDrive(pessoas)
    })
    return () => {
      vivo = false
    }
  }, [fileId])

  return useMemo(() => {
    const nomes = new Map<string, string>()
    for (const p of doDrive) if (p.email && p.name) nomes.set(p.email, p.name)
    if (user?.email && user.name && !user.name.includes('@')) nomes.set(user.email, user.name)

    const emails: string[] = []
    const incluir = (email: string | undefined) => {
      if (email && !emails.includes(email)) emails.push(email)
    }
    incluir(user?.email)
    doDrive.forEach((p) => incluir(p.email))
    emailsNosDados(dados).forEach(incluir)

    return emails.map((email) => {
      const nome = nomes.get(email)
      return { email, nome: nome ? primeiroNome(nome) : nomeDoEmail(email) }
    })
  }, [doDrive, dados, user])
}
