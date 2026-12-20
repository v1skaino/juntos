import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { CampoValor } from '@/shared/components/contas/campo-valor'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { Pilulas } from '@/shared/components/contas/pilulas'
import { dividirEmParcelas, formatarReais } from '@/shared/domain/contas/dinheiro'
import { faturaDaCompra } from '@/shared/domain/contas/fatura-calendario'
import type { Parcela } from '@/shared/domain/contas/ocorrencias'
import { jurosEDesconto } from '@/shared/domain/contas/pagamentos'
import type { Cartao, Centavos, Conta, Data } from '@/shared/domain/contas/types'
import { useAcao } from '@/shared/hooks/use-acao'
import { useContas } from '@/shared/hooks/use-contas'
import { nomeDoMes } from '../textos'

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

function lerVezes(texto: string): number | null {
  if (!/^\d+$/.test(texto.trim())) return null
  const vezes = Number(texto)
  return vezes >= 1 ? vezes : null
}

// "3x de R$ 360,00" (quando a divisão não é exata, a primeira leva o resto).
function parcelasNoCartao(total: Centavos, vezes: number): string {
  const valores = dividirEmParcelas(total, vezes)
  const primeira = valores[0]
  const demais = valores[valores.length - 1]
  if (primeira === demais) return `${vezes}x de ${formatarReais(primeira)}`
  return `${vezes}x de ${formatarReais(demais)} (a primeira de ${formatarReais(primeira)})`
}

function nomeDaParcela(conta: Conta, parcela: Parcela): string {
  return parcela.total !== null && parcela.total > 1
    ? `A parcela ${parcela.indice} de ${parcela.total} de ${conta.descricao}`
    : `A conta ${conta.descricao}`
}

export type PagarComCartaoProps = {
  conta: Conta
  parcela: Parcela
  hoje: Data
  onVoltar(): void
  onPago(): void
}

// Pagar uma conta fora do cartão com o cartão de crédito: escolhe o cartão,
// em quantas vezes e o total que ficou no cartão; mostra os juros e o que vai
// acontecer antes de confirmar. A recusa do domínio (ex.: a compra cairia
// numa fatura já paga) aparece abaixo do Confirmar.
export function PagarComCartao({ conta, parcela, hoje, onVoltar, onPago }: PagarComCartaoProps) {
  const { dados, acoes } = useContas()
  const cartoes: Cartao[] = (dados?.cartoes ?? []).filter((c) => !c.apagadoEm && !c.arquivadoEm)
  const [cartaoId, setCartaoId] = useState<string | null>(cartoes[0]?.id ?? null)
  const [vezesTexto, setVezesTexto] = useState('1')
  const [total, setTotal] = useState<Centavos | null>(parcela.valor)
  const confirmar = useAcao((opcoes: Parameters<typeof acoes.pagarComCartao>[1]) =>
    acoes.pagarComCartao(parcela, opcoes),
  )

  const cartao = cartoes.find((c) => c.id === cartaoId)
  const vezes = lerVezes(vezesTexto)
  const juros = total !== null ? jurosEDesconto(parcela.valor, total).juros : 0
  const pronto = cartao !== undefined && vezes !== null && total !== null && total > 0

  async function lidarComConfirmar() {
    if (!cartao || vezes === null || total === null) return
    const ok = await confirmar.executar({
      cartaoId: cartao.id,
      vezes,
      totalNoCartao: total,
      data: hoje,
    })
    if (ok) onPago()
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-[22px] pt-[18px] pb-10">
      <header className="entra flex min-h-11 items-center text-white" style={ordem(0)}>
        <button
          type="button"
          aria-label="Voltar"
          onClick={onVoltar}
          className="-ml-3 flex size-11 items-center justify-center text-[22px]"
        >
          ‹
        </button>
        <h1 className="flex-1 text-center font-medium">Pagar com cartão</h1>
        <span aria-hidden="true" className="size-11" />
      </header>

      <div className="entra mt-3.5 text-white" style={ordem(1)}>
        <p className="text-[13px]">
          {conta.descricao}
          {parcela.total !== null && parcela.total > 1
            ? ` · parcela ${parcela.indice} de ${parcela.total}`
            : ''}
        </p>
        <p className="text-[30px] leading-tight font-semibold">{formatarReais(parcela.valor)}</p>
      </div>

      <div className="entra mt-[80px] flex flex-col" style={ordem(2)}>
        <p className="text-texto-secundario mx-0.5 mt-4 mb-1.5 text-[13px]">Cartão</p>
        {cartoes.length > 0 ? (
          <Pilulas
            opcoes={cartoes.map((c) => ({ valor: c.id, rotulo: c.apelido }))}
            valor={cartaoId}
            onChange={setCartaoId}
          />
        ) : (
          <p className="text-sm">
            Nenhum cartão cadastrado.{' '}
            <Link
              to="/lancar/cartao"
              className="text-forte inline-flex min-h-11 items-center font-medium underline"
            >
              + Novo cartão
            </Link>
          </p>
        )}

        <div className="mt-2.5 flex gap-2.5">
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-texto-secundario text-sm">Em quantas vezes</span>
            <input
              type="text"
              inputMode="numeric"
              value={vezesTexto}
              onChange={(e) => setVezesTexto(e.target.value)}
              className="text-forte ring-divisoria min-h-11 rounded-2xl bg-white px-4 py-3 text-base ring-1 outline-none ring-inset"
            />
          </label>
          <div className="flex-1">
            <CampoValor valor={total} onChange={setTotal} rotulo="Total no cartão" />
          </div>
        </div>

        {juros > 0 && (
          <p className="bg-vencida/10 text-vencida mt-3 rounded-[14px] px-3.5 py-3 text-sm leading-snug">
            {formatarReais(juros)} de juros por pagar no crédito.
          </p>
        )}

        {pronto && (
          <section className="border-divisoria mt-3 border-t py-3.5">
            <h2 className="mb-1.5 text-[15px] font-semibold">O que vai acontecer</h2>
            <ul className="text-texto-secundario text-xs leading-relaxed">
              <li>{nomeDaParcela(conta, parcela)} fica paga, via cartão.</li>
              <li>
                Entra no {cartao.apelido}:{' '}
                {vezes === 1
                  ? `${formatarReais(total)} na fatura de `
                  : `${parcelasNoCartao(total, vezes)} a partir da fatura de `}
                {nomeDoMes(faturaDaCompra(hoje, cartao).mes)}.
              </li>
              {juros > 0 && <li>Os {formatarReais(juros)} aparecem em Juros no Resumo.</li>}
            </ul>
          </section>
        )}

        <button
          type="button"
          disabled={!pronto || confirmar.ocupado}
          onClick={() => void lidarComConfirmar()}
          className="bg-forte mt-4 min-h-[50px] rounded-2xl font-medium text-white disabled:opacity-60"
        >
          Confirmar
        </button>
        <ErroDaAcao erro={confirmar.erro} />
      </div>
    </main>
  )
}
