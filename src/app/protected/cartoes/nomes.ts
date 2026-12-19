import { useCallback } from 'react'
import { useContas } from '@/shared/hooks/use-contas'
import { useSession } from '@/shared/hooks/use-session'
import type { Data, Mes } from '@/shared/domain/contas/types'
import { hojeLocal } from '@/shared/utils/hoje-local'

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

// "dezembro" (com "de 2027" quando o ano não é o de hoje).
export function nomeDoMes(mes: Mes): string {
  const [ano, numero] = mes.split('-')
  const nome = MESES[Number(numero) - 1]
  return ano === hojeLocal().slice(0, 4) ? nome : `${nome} de ${ano}`
}

// "12/dez".
export function dataCurta(data: Data): string {
  const [, mes, dia] = data.split('-')
  return `${Number(dia)}/${MESES[Number(mes) - 1].slice(0, 3)}`
}

function primeiroNome(texto: string): string {
  const nome = texto.trim().split(/\s+/)[0] ?? ''
  return nome.charAt(0).toUpperCase() + nome.slice(1)
}

// Nome curto de um dono ou de quem pegou emprestado: "junto$", o nome da
// `Pessoa` de fora, o primeiro nome de quem está logado, ou (para o outro do
// casal, que só aparece pelo e-mail na planilha) o começo do e-mail.
export function useNomeDe(): (id: string) => string {
  const { dados } = useContas()
  const { user } = useSession()
  const pessoas = dados?.pessoas

  return useCallback(
    (id: string) => {
      if (id === 'junto') return 'junto$'
      const pessoa = pessoas?.find((p) => p.id === id)
      if (pessoa) return pessoa.nome
      if (user && id === user.email && user.name && !user.name.includes('@')) {
        return primeiroNome(user.name)
      }
      return primeiroNome(id.split('@')[0].replace(/[._-]+/g, ' '))
    },
    [pessoas, user],
  )
}
