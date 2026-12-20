import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/shared/utils/cn'

// Peças visuais dos formulários de lançamento (`docs/prototipos/cadastro.html`
// e "2. Entrada com nota" de `empresa.html`): cabeçalho com "‹" nas ondas,
// campo branco com rótulo pequeno (`.field`), o rótulo das fileiras de
// pílulas (`.glbl`) e os botões de baixo (principal e secundário).

/** `--ordem` da entrada em sequência (`TransicaoDeTela`). */
export function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

export const BOTAO_PRINCIPAL =
  'bg-forte flex min-h-[50px] w-full items-center justify-center rounded-2xl text-[15px] font-medium text-white disabled:opacity-60'
export const BOTAO_SECUNDARIO =
  'text-forte ring-divisoria flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-white text-[15px] font-medium ring-1 ring-inset disabled:opacity-60'

/** Classe do `<input>` dentro de um `Campo`. */
export const CLASSE_ENTRADA = 'mt-0.5 min-h-7 w-full bg-transparent text-[17px] outline-none'

export function Cabecalho({ titulo, onVoltar }: { titulo: string; onVoltar(): void }) {
  return (
    <header className="entra flex min-h-11 items-center text-white" style={ordem(0)}>
      <button
        type="button"
        aria-label="Voltar"
        onClick={onVoltar}
        className="-ml-3 flex size-11 items-center justify-center text-[22px]"
      >
        ‹
      </button>
      <h1 className="flex-1 text-center font-medium">{titulo}</h1>
      <span aria-hidden="true" className="size-11" />
    </header>
  )
}

export function Campo({
  rotulo,
  dica,
  children,
  className,
}: {
  rotulo: string
  dica?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'ring-divisoria mt-2.5 flex flex-col rounded-2xl bg-white px-4 py-3 ring-1 ring-inset',
        className,
      )}
    >
      <label className="flex flex-col">
        <span className="text-texto-secundario text-xs">{rotulo}</span>
        {children}
      </label>
      {dica && <p className="text-texto-secundario mt-1 text-xs">{dica}</p>}
    </div>
  )
}

export function RotuloDaFileira({ children }: { children: ReactNode }) {
  return <p className="text-texto-secundario mx-0.5 mt-4 mb-1.5 text-[13px]">{children}</p>
}

export function BotaoSalvar({
  children,
  ocupado,
  onClick,
}: {
  children: ReactNode
  ocupado: boolean
  onClick(): void
}) {
  return (
    <button
      type="button"
      disabled={ocupado}
      onClick={onClick}
      className={cn(BOTAO_PRINCIPAL, 'mt-[18px]')}
    >
      {children}
    </button>
  )
}
