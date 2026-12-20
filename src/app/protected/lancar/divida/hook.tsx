import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { pessoaAtiva, pessoaComNome } from '@/app/protected/ajustes/pessoas/hook'
import { chaveDaDivida, mesmaConta } from '@/app/protected/dividas/hook'
import { mesDe } from '@/shared/domain/contas/datas'
import { contasPorPessoa } from '@/shared/domain/contas/pessoas'
import type { Centavos, Data, MovimentoDivida, Pessoa } from '@/shared/domain/contas/types'
import { validarMovimento } from '@/shared/domain/contas/validacoes'
import { useAcao, type ResultadoAcao } from '@/shared/hooks/use-acao'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import { usePessoasDoCasal, type PessoaDoCasal } from '@/shared/hooks/use-pessoas-do-casal'
import { useSession } from '@/shared/hooks/use-session'
import { hojeLocal } from '@/shared/utils/hoje-local'

export type Sentido = MovimentoDivida['sentido']
export type Vencimento = 'sem-data' | 'parcelada'

export type FormularioDivida = {
  valor: Centavos | null
  sentido: Sentido
  pessoaId: string | null
  descricao: string
  credor: string
  data: Data
  vencimento: Vencimento
  /** Texto do campo (vira número só ao salvar, validado pelo domínio). */
  parcelas: string
  primeiroVencimento: Data | ''
}

type UseNovaDivida = {
  hoje: Data
  form: FormularioDivida
  mudar<K extends keyof FormularioDivida>(campo: K, valor: FormularioDivida[K]): void
  pessoas: Pessoa[]
  casal: PessoaDoCasal[]
  /** Nome da pessoa com quem já há uma dívida em aberto nesse sentido e credor. */
  jaExiste: string | null
  criarPessoa: ResultadoAcao<[nome: string]>
  salvar: ResultadoAcao<[]>
}

// Nova dívida (empréstimo): com quem, em que sentido, para quê, de quem do
// casal, a data e se é sem data (vai abatendo) ou parcelada combinada
// (parcelas + 1º vencimento). Uma dívida já existente com a mesma pessoa
// só soma (o domínio junta por pessoa, sentido e credor).
export function useNovaDivida(): UseNovaDivida {
  useCena('topo')
  const navigate = useNavigate()
  const { dados, acoes } = useContas()
  const { user } = useSession()
  const casal = usePessoasDoCasal(dados)
  const hoje = hojeLocal()

  const [form, setForm] = useState<FormularioDivida>(() => ({
    valor: null,
    sentido: 'devemos',
    pessoaId: null,
    descricao: '',
    credor: user?.email ?? '',
    data: hoje,
    vencimento: 'sem-data',
    parcelas: '',
    primeiroVencimento: '',
  }))

  function mudar<K extends keyof FormularioDivida>(campo: K, valor: FormularioDivida[K]) {
    setForm((atual) => ({ ...atual, [campo]: valor }))
  }

  const todas = useMemo(() => dados?.pessoas ?? [], [dados])
  const pessoas = useMemo(() => todas.filter(pessoaAtiva), [todas])

  const jaExiste = useMemo(() => {
    if (!dados || !form.pessoaId) return null
    const alvo = { pessoaId: form.pessoaId, sentido: form.sentido, credor: form.credor }
    const aberta = contasPorPessoa(dados, mesDe(hoje), hoje).find(
      (c) => mesmaConta(c, alvo) && c.total > 0,
    )
    return aberta ? (todas.find((p) => p.id === form.pessoaId)?.nome ?? null) : null
  }, [dados, form.pessoaId, form.sentido, form.credor, hoje, todas])

  // Nome igual (sem acento/caixa) a uma já cadastrada escolhe a existente.
  const criarPessoa = useAcao(async (nome: string) => {
    const existente = pessoaComNome(todas, nome)
    if (existente) {
      mudar('pessoaId', existente.id)
      return
    }
    const nova = await acoes.salvarPessoa({ nome: nome.trim().replace(/\s+/g, ' ') })
    mudar('pessoaId', nova.id)
  })

  const salvar = useAcao(async () => {
    if (form.valor === null) throw new Error('Informe o valor.')
    if (!form.pessoaId) throw new Error('Escolha com quem é a dívida.')
    if (!form.credor) throw new Error('Escolha quem do casal.')
    const parcelada = form.vencimento === 'parcelada'
    const movimento = {
      pessoaId: form.pessoaId,
      sentido: form.sentido,
      credor: form.credor,
      tipo: 'emprestimo' as const,
      valor: form.valor,
      data: form.data || hoje,
      descricao: form.descricao.trim(),
      ...(parcelada
        ? {
            parcelas: form.parcelas.trim() === '' ? Number.NaN : Number(form.parcelas),
            primeiroVencimento: form.primeiroVencimento || undefined,
          }
        : {}),
    }
    // Mesmas regras (e mensagens) da ação, antes de gravar.
    validarMovimento(movimento)
    await acoes.salvarMovimentoDivida(movimento)
    navigate(`/dividas/${chaveDaDivida(movimento)}`, { replace: true })
  })

  return { hoje, form, mudar, pessoas, casal, jaExiste, criarPessoa, salvar }
}
