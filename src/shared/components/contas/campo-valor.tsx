import { useEffect, useRef, useState, type ChangeEvent, type FocusEvent } from 'react'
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
// Se `valor` mudar de fora (não por causa do que a própria pessoa digitou
// aqui), o texto resincroniza; ao perder o foco, o texto reformata no
// padrão ("1.500,00").
export function CampoValor({ valor, onChange, rotulo, grande = false }: CampoValorProps) {
  const [texto, setTexto] = useState(() => (valor !== null ? escreverValor(valor) : ''))
  // Último valor emitido por este campo (via `onChange`); serve para
  // diferenciar "o valor mudou porque eu digitei" (não resincroniza, para
  // não atropelar o que a pessoa está digitando) de "o valor mudou de
  // fora" (resincroniza o texto mostrado).
  const ultimoEmitidoRef = useRef(valor)

  useEffect(() => {
    if (valor !== ultimoEmitidoRef.current) {
      ultimoEmitidoRef.current = valor
      setTexto(valor !== null ? escreverValor(valor) : '')
    }
  }, [valor])

  function lidarComMudanca(evento: ChangeEvent<HTMLInputElement>) {
    const novoTexto = evento.target.value
    setTexto(novoTexto)
    const lido = lerValorDigitado(novoTexto)
    ultimoEmitidoRef.current = lido
    onChange(lido)
  }

  function lidarComBlur(evento: FocusEvent<HTMLInputElement>) {
    const lido = lerValorDigitado(evento.target.value)
    if (lido !== null) setTexto(escreverValor(lido))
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
        onBlur={lidarComBlur}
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
