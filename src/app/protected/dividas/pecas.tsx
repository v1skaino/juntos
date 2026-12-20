import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'

// Peças visuais das telas de dívidas (e de Pessoas, nos ajustes): botões,
// campo e o cabeçalho "‹ Título" nas ondas.

export const BOTAO_PRINCIPAL =
  'bg-forte flex min-h-[50px] items-center justify-center rounded-2xl text-[15px] font-medium text-white disabled:opacity-60'
export const BOTAO_SECUNDARIO =
  'text-forte ring-divisoria flex min-h-[50px] items-center justify-center rounded-2xl bg-white text-[15px] font-medium ring-1 ring-inset disabled:opacity-60'
export const CAMPO =
  'text-forte ring-divisoria min-h-11 rounded-2xl bg-white px-4 py-3 text-base ring-1 outline-none ring-inset'

export function Cabecalho({
  titulo,
  voltarPara,
  direita,
}: {
  titulo: string
  voltarPara: string
  direita?: ReactNode
}) {
  return (
    <header
      className="entra flex min-h-11 items-center text-white"
      style={{ '--ordem': 0 } as CSSProperties}
    >
      <Link
        to={voltarPara}
        aria-label="Voltar"
        className="-ml-3 flex size-11 items-center justify-center text-[22px]"
      >
        ‹
      </Link>
      <h1 className="flex-1 truncate text-center font-medium">{titulo}</h1>
      {direita ?? <span aria-hidden="true" className="size-11" />}
    </header>
  )
}
