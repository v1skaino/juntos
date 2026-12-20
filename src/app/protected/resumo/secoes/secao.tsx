import type { CSSProperties, ReactNode } from 'react'

export type SecaoProps = {
  titulo: ReactNode
  /** Valor à direita do título (ex.: o saldo acumulado). */
  aDireita?: ReactNode
  ordem: number
  children: ReactNode
}

// Seção do Resumo direto no fundo (sem card), separada da anterior por uma
// divisória fina; entra em sequência na troca de tela.
export function Secao({ titulo, aDireita, ordem, children }: SecaoProps) {
  return (
    <section
      className="entra border-divisoria border-t py-[18px] first-of-type:border-t-0"
      style={{ '--ordem': ordem } as CSSProperties}
    >
      <h2 className="mb-1.5 flex justify-between gap-2 text-[15px] font-semibold">
        <span>{titulo}</span>
        {aDireita !== undefined && <span>{aDireita}</span>}
      </h2>
      {children}
    </section>
  )
}
