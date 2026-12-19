import { cn } from '@/shared/utils/cn'

export type OpcaoSegmentada<T extends string> = {
  valor: T
  rotulo: string
}

export type SeletorSegmentadoProps<T extends string> = {
  opcoes: OpcaoSegmentada<T>[]
  valor: T
  onChange(v: T): void
}

// Faixa branca com o ativo preenchido na cor forte do tema (ex.: A pagar |
// Entradas | Dívidas, ou o seletor de visão do Resumo).
export function SeletorSegmentado<T extends string>({
  opcoes,
  valor,
  onChange,
}: SeletorSegmentadoProps<T>) {
  return (
    <div role="group" className="flex gap-0.5 rounded-full bg-white p-[3px]">
      {opcoes.map((opcao) => {
        const ativo = opcao.valor === valor
        return (
          <button
            key={opcao.valor}
            type="button"
            aria-pressed={ativo}
            onClick={() => onChange(opcao.valor)}
            className={cn(
              'min-h-11 flex-1 rounded-full px-3 text-sm',
              ativo ? 'bg-forte font-medium text-white' : 'text-forte',
            )}
          >
            {opcao.rotulo}
          </button>
        )
      })}
    </div>
  )
}
