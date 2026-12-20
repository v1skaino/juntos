import { useState } from 'react'
import { CampoValor } from '@/shared/components/contas/campo-valor'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { Folha } from '@/shared/components/contas/folha'
import { Pilulas } from '@/shared/components/contas/pilulas'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import type { ItemAReceber } from '@/shared/domain/contas/entradas-do-mes'
import type { Centavos, Data } from '@/shared/domain/contas/types'
import { diaMes } from '../textos'

export type ConfirmacaoRecebi = {
  valor: Centavos
  data: Data
  /** Devolução: e-mail de quem do casal recebe (a conta escolhida). */
  credor?: string
}

export type FolhaRecebiProps = {
  item: ItemAReceber
  titulo: string
  hoje: Data
  ocupado: boolean
  erro: string | null
  /** Nome de quem do casal é credor (para escolher a conta da devolução). */
  nomeDe(email: string): string
  onConfirmar(confirmacao: ConfirmacaoRecebi): void
  onFechar(): void
}

// "Recebi": confere o valor (já preenchido com o esperado) e a data (hoje).
// Numa devolução de quem deve aos dois do casal, pede a qual dívida ela se
// refere.
export function FolhaRecebi({
  item,
  titulo,
  hoje,
  ocupado,
  erro,
  nomeDe,
  onConfirmar,
  onFechar,
}: FolhaRecebiProps) {
  const contas = item.tipo === 'devolucao' ? item.contas : []
  // Quem deve aos dois do casal: só confirma depois de escolher a dívida, e o
  // valor vem o dela.
  const escolher = contas.length > 1
  const [credor, setCredor] = useState<string | null>(
    contas.length === 1 ? contas[0].conta.credor : null,
  )
  const [valor, setValor] = useState<Centavos | null>(escolher ? null : item.valor)
  const [data, setData] = useState<Data>(hoje)

  function escolherConta(email: string) {
    setCredor(email)
    const divida = contas.find((c) => c.conta.credor === email)
    if (divida) setValor(divida.valor)
  }

  return (
    <Folha aberto titulo={titulo} onFechar={onFechar}>
      <div className="flex flex-col">
        {escolher && (
          <div className="mb-2.5">
            <p className="text-texto-secundario mx-0.5 mb-1.5 text-[13px]">
              Escolha a qual dívida essa devolução se refere.
            </p>
            <Pilulas
              opcoes={contas.map((c) => ({
                valor: c.conta.credor,
                rotulo: `Para ${nomeDe(c.conta.credor)} · ${formatarReais(c.valor)}`,
              }))}
              valor={credor}
              onChange={escolherConta}
            />
          </div>
        )}
        <CampoValor valor={valor} onChange={setValor} rotulo="Valor recebido" />
        <label className="mt-2.5 flex flex-col gap-1">
          <span className="text-texto-secundario text-sm">
            Data{data === hoje ? ` · Hoje, ${diaMes(hoje)}` : ''}
          </span>
          <input
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            className="text-forte ring-divisoria min-h-11 rounded-2xl bg-white px-4 py-3 text-base ring-1 outline-none ring-inset"
          />
        </label>
        <button
          type="button"
          disabled={ocupado || valor === null || !data || (escolher && credor === null)}
          onClick={() => valor !== null && onConfirmar({ valor, data, ...(credor && { credor }) })}
          className="bg-forte mt-4 min-h-[50px] rounded-2xl font-medium text-white disabled:opacity-60"
        >
          Confirmar
        </button>
        <ErroDaAcao erro={erro} />
      </div>
    </Folha>
  )
}
