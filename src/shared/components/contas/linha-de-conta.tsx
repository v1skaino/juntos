import { cn } from '@/shared/utils/cn'
import type { Centavos } from '@/shared/domain/contas/types'
import { formatarReais } from '@/shared/domain/contas/dinheiro'

export type TomDaSituacao = 'vencida' | 'atencao' | 'neutro' | 'paga'

export type SituacaoLinha = {
  texto: string
  tom: TomDaSituacao
}

/** Botão pequeno no lugar do quadradinho (ex.: "Recebi"). */
export type AcaoDaLinha = {
  rotulo: string
  onClick(): void
  desabilitada?: boolean
}

export type LinhaDeContaProps = {
  dia: number
  nome: string
  situacao: SituacaoLinha
  /** Sem `dono`, a etiqueta de quem é não aparece. */
  dono?: string
  valor: Centavos
  paga: boolean
  onTogglePaga?(): void
  onClick?(): void
  /** Troca o quadradinho por um botão pequeno na cor forte. */
  acao?: AcaoDaLinha
  /** Nome do quadradinho marcado para o leitor de tela (padrão "Paga"). */
  rotuloMarcada?: string
}

const COR_DO_TOM: Record<TomDaSituacao, string> = {
  vencida: 'text-vencida',
  atencao: 'text-forte',
  neutro: 'text-texto-secundario',
  paga: 'text-paga',
}

// Linha de uma conta (a pagar, a receber ou dívida): dia, nome e situação,
// de quem é e o valor, com o quadradinho para marcar/desmarcar como paga
// direto na lista, sem abrir o detalhe.
export function LinhaDeConta({
  dia,
  nome,
  situacao,
  dono,
  valor,
  paga,
  onTogglePaga,
  onClick,
  acao,
  rotuloMarcada = 'Paga',
}: LinhaDeContaProps) {
  return (
    <div className="border-divisoria flex items-center gap-2.5 border-b py-2.5 text-[15px]">
      <div className={cn('w-[30px] shrink-0 text-center font-semibold', COR_DO_TOM[situacao.tom])}>
        {dia}
      </div>
      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        className={cn('min-w-0 flex-1 text-left', paga && 'opacity-55')}
      >
        <div className="truncate">{nome}</div>
        <div className={cn('truncate text-xs', COR_DO_TOM[situacao.tom])}>{situacao.texto}</div>
      </button>
      {dono !== undefined && (
        <span className="bg-fundo text-forte shrink-0 rounded-full px-2 py-0.5 text-[11px]">
          {dono}
        </span>
      )}
      <div className="w-[78px] shrink-0 text-right">{formatarReais(valor)}</div>
      {acao ? (
        <button
          type="button"
          onClick={acao.onClick}
          disabled={acao.desabilitada}
          className="flex min-h-11 shrink-0 items-center justify-center disabled:opacity-60"
        >
          <span className="bg-forte rounded-full px-2.5 py-1.5 text-xs font-medium text-white">
            {acao.rotulo}
          </span>
        </button>
      ) : (
        <button
          type="button"
          aria-pressed={paga}
          aria-label={paga ? rotuloMarcada : 'Marcar como paga'}
          onClick={onTogglePaga}
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center"
        >
          <span
            aria-hidden="true"
            className={cn(
              'flex h-6 w-6 items-center justify-center rounded-lg text-[13px]',
              paga ? 'bg-paga text-white' : 'ring-divisoria ring-1',
            )}
          >
            {paga && '✓'}
          </span>
        </button>
      )}
    </div>
  )
}
