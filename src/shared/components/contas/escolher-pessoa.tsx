import { useEffect, useRef, useState } from 'react'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { Pilulas } from '@/shared/components/contas/pilulas'
import type { Pessoa } from '@/shared/domain/contas/types'
import { useAcao } from '@/shared/hooks/use-acao'
import { useContas } from '@/shared/hooks/use-contas'
import { usePessoasDoCasal } from '@/shared/hooks/use-pessoas-do-casal'
import { useSession } from '@/shared/hooks/use-session'

export type EscolherPessoaProps = {
  /** Id de `Pessoa`, e-mail do casal, ou `null` (ninguém). */
  valor: string | null
  onChange(v: string | null): void
  /** Mostra "+ Nova pessoa" (cadastra na hora, sugerindo as parecidas). */
  permitirNova?: boolean
}

const NINGUEM = ''

// Nome comparável: sem acento, sem diferença de maiúscula e sem espaço sobrando.
export function normalizarNome(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function ativa(p: Pessoa): boolean {
  return !p.apagadoEm && !p.arquivadaEm
}

// "Emprestado para": pílulas com "Ninguém", as pessoas de fora cadastradas e
// o outro do casal. "+ Nova pessoa" abre um campo; ao digitar, sugere as
// pessoas já cadastradas com nome parecido (sem acento/caixa) para não
// duplicar, e "Adicionar" com um nome igual a um já cadastrado escolhe o
// existente em vez de criar outro.
export function EscolherPessoa({ valor, onChange, permitirNova = false }: EscolherPessoaProps) {
  const { dados, acoes } = useContas()
  const { user } = useSession()
  const casal = usePessoasDoCasal(dados)
  const [criando, setCriando] = useState(false)
  const [nome, setNome] = useState('')
  const campoRef = useRef<HTMLInputElement>(null)
  const criar = useAcao(async (n: string) => {
    const nova = await acoes.salvarPessoa({ nome: n })
    onChange(nova.id)
  })

  useEffect(() => {
    if (criando) campoRef.current?.focus()
  }, [criando])

  const pessoas = (dados?.pessoas ?? []).filter((p) => ativa(p) || p.id === valor)
  const outros = casal.filter((m) => m.email !== user?.email)
  const opcoes = [
    { valor: NINGUEM, rotulo: 'Ninguém' },
    ...pessoas.map((p) => ({ valor: p.id, rotulo: p.nome })),
    ...outros.map((m) => ({ valor: m.email, rotulo: m.nome })),
  ]

  const digitado = normalizarNome(nome)
  const parecidas =
    digitado.length >= 2
      ? pessoas.filter((p) => {
          const n = normalizarNome(p.nome)
          return n.includes(digitado) || digitado.includes(n)
        })
      : []

  function fechar() {
    setCriando(false)
    setNome('')
    criar.limpar()
  }

  function escolher(id: string) {
    onChange(id)
    fechar()
  }

  async function adicionar() {
    const limpo = nome.trim().replace(/\s+/g, ' ')
    if (limpo === '') return
    const igual = pessoas.find((p) => normalizarNome(p.nome) === normalizarNome(limpo))
    if (igual) {
      escolher(igual.id)
      return
    }
    if (await criar.executar(limpo)) fechar()
  }

  return (
    <div className="flex flex-col gap-2">
      <Pilulas
        opcoes={opcoes}
        valor={valor ?? NINGUEM}
        onChange={(v) => onChange(v === NINGUEM ? null : v)}
      />

      {permitirNova && !criando && (
        <div>
          <button
            type="button"
            onClick={() => setCriando(true)}
            className="text-forte ring-divisoria min-h-11 rounded-full bg-white px-3 text-sm ring-1 ring-inset"
          >
            + Nova pessoa
          </button>
        </div>
      )}

      {permitirNova && criando && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <input
              ref={campoRef}
              type="text"
              aria-label="Nome da pessoa"
              placeholder="Nome da pessoa"
              value={nome}
              onChange={(e) => {
                setNome(e.target.value)
                criar.limpar()
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void adicionar()
                }
                if (e.key === 'Escape') fechar()
              }}
              className="ring-divisoria min-h-11 min-w-0 flex-1 rounded-full bg-white px-4 text-sm ring-1 outline-none ring-inset"
            />
            <button
              type="button"
              disabled={criar.ocupado || nome.trim() === ''}
              onClick={() => void adicionar()}
              className="bg-forte min-h-11 shrink-0 rounded-full px-4 text-sm font-medium text-white disabled:opacity-50"
            >
              Adicionar
            </button>
          </div>
          {parecidas.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-texto-secundario text-sm">Já cadastrada:</span>
              {parecidas.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => escolher(p.id)}
                  className="text-forte ring-divisoria min-h-11 rounded-full bg-white px-3 text-sm ring-1 ring-inset"
                >
                  {p.nome}
                </button>
              ))}
            </div>
          )}
          <ErroDaAcao erro={criar.erro} />
        </div>
      )}
    </div>
  )
}
