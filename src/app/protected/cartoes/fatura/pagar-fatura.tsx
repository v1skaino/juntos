import { useState, type CSSProperties } from 'react'
import { dataCurta } from '@/app/protected/cartoes/formatos'
import { CampoValor } from '@/shared/components/contas/campo-valor'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { ValorGrande } from '@/shared/components/contas/valor-grande'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import { jurosDoPagamento, type FaturaDoMes } from '@/shared/domain/contas/faturas'
import type { Cartao, Centavos, Data } from '@/shared/domain/contas/types'
import type { ResultadoAcao } from '@/shared/hooks/use-acao'

export type PagarFaturaProps = {
  cartao: Cartao
  fatura: FaturaDoMes
  hoje: Data
  pagar: ResultadoAcao<[Centavos, Data]>
  onVoltar(): void
}

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

// "Pagar fatura": valor pago (padrão: o total) e data; o que passar do total
// entra como juros, e menos que o total é recusado. Protótipo:
// `docs/prototipos/cartoes.html` ("4. Pagar fatura").
export function PagarFatura({ cartao, fatura, hoje, pagar, onVoltar }: PagarFaturaProps) {
  const [valor, setValor] = useState<Centavos | null>(fatura.total)
  const [data, setData] = useState<Data>(hoje)
  const juros = valor !== null ? jurosDoPagamento(fatura.total, valor) : 0

  return (
    <main className="mx-auto w-full max-w-[480px] px-[22px] pt-[18px] pb-10">
      <div className="entra flex items-center justify-between text-white" style={ordem(0)}>
        <button
          type="button"
          aria-label="Voltar para a fatura"
          onClick={onVoltar}
          className="flex min-h-11 min-w-11 items-center text-[22px]"
        >
          ‹
        </button>
        <h1 className="font-medium">Pagar fatura</h1>
        <span className="min-w-11" />
      </div>

      <div className="entra mt-4" style={ordem(1)}>
        <ValorGrande
          rotulo={`${cartao.apelido} · vence ${dataCurta(fatura.vencimento)}`}
          valor={fatura.total}
        />
      </div>

      <div className="h-24" />

      <div className="entra flex flex-col" style={ordem(2)}>
        <CampoValor valor={valor} onChange={setValor} rotulo="Valor pago" />

        <label className="text-forte mt-2.5 flex flex-col gap-1">
          <span className="text-texto-secundario text-sm">Data do pagamento</span>
          <input
            type="date"
            value={data}
            onChange={(evento) => evento.target.value && setData(evento.target.value)}
            className="ring-divisoria min-h-11 rounded-2xl bg-white px-4 py-3 text-base ring-1 outline-none ring-inset"
          />
        </label>

        {juros > 0 && (
          <p className="bg-vencida/10 text-vencida mt-3 rounded-[14px] px-3.5 py-3 text-sm">
            {formatarReais(juros)} a mais: entra como juros.
          </p>
        )}

        <button
          type="button"
          disabled={valor === null || pagar.ocupado}
          onClick={() => valor !== null && void pagar.executar(valor, data)}
          className="bg-forte mt-[18px] min-h-[50px] rounded-2xl font-medium text-white disabled:opacity-60"
        >
          {pagar.ocupado ? 'Pagando…' : 'Confirmar pagamento'}
        </button>
        <ErroDaAcao erro={pagar.erro} />

        <p className="text-texto-secundario mt-3 text-xs">
          Pagando, todas as compras desta fatura ficam pagas.
        </p>
      </div>
    </main>
  )
}
