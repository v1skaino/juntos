import { useState, type CSSProperties } from 'react'
import { CampoValor } from '@/shared/components/contas/campo-valor'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { SeletorSegmentado } from '@/shared/components/contas/seletor-segmentado'
import { ValorGrande } from '@/shared/components/contas/valor-grande'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import { diferencaDoAjuste, type FaturaDoMes } from '@/shared/domain/contas/faturas'
import type { Centavos } from '@/shared/domain/contas/types'
import type { ResultadoAcao } from '@/shared/hooks/use-acao'

type TipoAjuste = 'outros' | 'juros'

export type AjustarValorProps = {
  /** "janeiro" (ou "janeiro de 2027"). */
  nomeDoMes: string
  fatura: FaturaDoMes
  ajustar: ResultadoAcao<[Centavos, TipoAjuste]>
  onVoltar(): void
}

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

// "Ajustar valor": o valor que veio no banco; a diferença sobre o lançado é
// "Outros" ou "Juros e encargos". Protótipo: `docs/prototipos/cartoes.html`
// ("3. Ajustar valor").
export function AjustarValor({ nomeDoMes, fatura, ajustar, onVoltar }: AjustarValorProps) {
  const [valor, setValor] = useState<Centavos | null>(fatura.ajuste ? fatura.total : null)
  const [tipo, setTipo] = useState<TipoAjuste>(fatura.ajuste?.tipo ?? 'outros')
  const diferenca = valor !== null ? diferencaDoAjuste(fatura.somaLancada, valor) : 0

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
        <h1 className="font-medium">Ajustar fatura de {nomeDoMes}</h1>
        <span className="min-w-11" />
      </div>

      <div className="entra mt-4" style={ordem(1)}>
        <ValorGrande rotulo="Lançado até agora" valor={fatura.somaLancada} />
      </div>

      <div className="h-24" />

      <div className="entra flex flex-col" style={ordem(2)}>
        <CampoValor valor={valor} onChange={setValor} rotulo="Valor que veio no banco" />

        <p className="text-texto-secundario mx-0.5 mt-3 mb-1.5 text-xs">
          A diferença de <b className="text-forte">{formatarReais(diferenca)}</b> é:
        </p>
        <SeletorSegmentado<TipoAjuste>
          opcoes={[
            { valor: 'outros', rotulo: 'Outros' },
            { valor: 'juros', rotulo: 'Juros e encargos' },
          ]}
          valor={tipo}
          onChange={setTipo}
        />

        <button
          type="button"
          disabled={valor === null || ajustar.ocupado}
          onClick={() => valor !== null && void ajustar.executar(valor, tipo)}
          className="bg-forte mt-[18px] min-h-[50px] rounded-2xl font-medium text-white disabled:opacity-60"
        >
          {ajustar.ocupado ? 'Salvando…' : 'Salvar ajuste'}
        </button>
        <ErroDaAcao erro={ajustar.erro} />

        <p className="text-texto-secundario mt-3 text-xs leading-[1.45]">
          O valor não pode ser menor que o lançado. Se você lançar depois uma compra dessa fatura, a
          diferença diminui sozinha.
        </p>
      </div>
    </main>
  )
}
