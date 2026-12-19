import { useState, type ChangeEvent } from 'react'
import { cn } from '@/shared/utils/cn'
import type { Centavos } from '@/shared/domain/contas/types'
import { escreverValor, lerValorDigitado } from '@/shared/utils/valor-digitado'

export type CampoValorProps = {
  valor: Centavos | null
  onChange(v: Centavos | null): void
  rotulo: string
  /** Valor nas ondas dos formulários: texto grande e branco. */
  grande?: boolean
}

// Campo de dinheiro: teclado numérico (`inputMode="decimal"`), aceita o
// texto digitado de qualquer jeito comum em pt-BR e devolve centavos (ou
// `null` com o campo vazio/inválido, nunca `NaN`) via `lerValorDigitado`.
export function CampoValor({ valor, onChange, rotulo, grande = false }: CampoValorProps) {
  const [texto, setTexto] = useState(() => (valor !== null ? escreverValor(valor) : ''))

  function lidarComMudanca(evento: ChangeEvent<HTMLInputElement>) {
    const novoTexto = evento.target.value
    setTexto(novoTexto)
    onChange(lerValorDigitado(novoTexto))
  }

  return (
    <label className={cn('flex flex-col', grande ? 'gap-1' : 'text-forte gap-1')}>
      <span className={cn('text-sm', grande ? 'text-white/90' : 'text-texto-secundario')}>
        {rotulo}
      </span>
      <input
        type="text"
        inputMode="decimal"
        value={texto}
        onChange={lidarComMudanca}
        className={cn(
          'min-h-11 bg-transparent outline-none',
          grande
            ? 'text-[38px] font-semibold text-white'
            : 'ring-divisoria rounded-2xl bg-white px-4 py-3 text-base ring-1 ring-inset',
        )}
      />
    </label>
  )
}
