import type { CSSProperties, ReactNode } from 'react'
import { Pilulas } from '@/shared/components/contas/pilulas'
import { cn } from '@/shared/utils/cn'
import type { OpcoesDaEntrada } from './opcoes'

// Peças visuais dos formulários de entrada e de recebimento fixo
// (`docs/prototipos/empresa.html`, "2. Entrada com nota", na linguagem de
// `cadastro.html`): cabeçalho com "‹" nas ondas, campo branco com rótulo
// pequeno, rótulo das fileiras de pílulas e o interruptor "Com nota fiscal".

export function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

export const BOTAO_PRINCIPAL =
  'bg-forte flex min-h-[50px] w-full items-center justify-center rounded-2xl text-[15px] font-medium text-white disabled:opacity-60'
export const BOTAO_SECUNDARIO =
  'text-forte ring-divisoria flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-white text-[15px] font-medium ring-1 ring-inset disabled:opacity-60'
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

type CamposComunsProps = {
  opcoes: OpcoesDaEntrada
  descricao: string
  onDescricao(v: string): void
  dono: string
  onDono(v: string): void
  categoriaId: string | null
  onCategoria(v: string): void
}

// Descrição, de quem é e categoria de entrada.
export function CamposComuns({
  opcoes,
  descricao,
  onDescricao,
  dono,
  onDono,
  categoriaId,
  onCategoria,
}: CamposComunsProps) {
  return (
    <>
      <Campo rotulo="Descrição">
        <input
          type="text"
          value={descricao}
          onChange={(e) => onDescricao(e.target.value)}
          className={CLASSE_ENTRADA}
        />
      </Campo>
      <RotuloDaFileira>De quem é</RotuloDaFileira>
      <Pilulas opcoes={opcoes.donos} valor={dono} onChange={onDono} />
      <RotuloDaFileira>Categoria</RotuloDaFileira>
      <Pilulas opcoes={opcoes.categorias} valor={categoriaId} onChange={onCategoria} />
    </>
  )
}

type NotaFiscalProps = {
  opcoes: OpcoesDaEntrada
  comNota: boolean
  onComNota(v: boolean): void
  empresaId: string | null
  onEmpresa(v: string): void
  /** Só a entrada tem número da nota; sem ele, o campo não aparece. */
  numeroNota?: { valor: string; onChange(v: string): void }
}

// Interruptor "Com nota fiscal": ligado, escolhe a empresa (e, na entrada, o
// número da nota, opcional). Toda entrada ligada a uma empresa conta como
// nota, com ou sem número.
export function NotaFiscal({
  opcoes,
  comNota,
  onComNota,
  empresaId,
  onEmpresa,
  numeroNota,
}: NotaFiscalProps) {
  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={comNota}
        onClick={() => onComNota(!comNota)}
        className="mt-4 flex min-h-11 w-full items-center justify-between px-0.5 py-3 text-left"
      >
        <span>
          <span className="block text-[15px]">Com nota fiscal</span>
          <span className="text-texto-secundario block text-xs">
            entra no faturamento da empresa
          </span>
        </span>
        <span
          aria-hidden="true"
          className={cn(
            'relative h-7 w-[46px] shrink-0 rounded-full transition-colors motion-reduce:transition-none',
            comNota ? 'bg-forte' : 'bg-divisoria',
          )}
        >
          <span
            className={cn(
              'absolute top-[3px] size-[22px] rounded-full bg-white transition-[left] motion-reduce:transition-none',
              comNota ? 'left-[21px]' : 'left-[3px]',
            )}
          />
        </span>
      </button>
      {comNota &&
        (opcoes.empresas.length > 0 ? (
          <>
            <Pilulas opcoes={opcoes.empresas} valor={empresaId} onChange={onEmpresa} />
            {numeroNota && (
              <Campo rotulo="Número da nota (opcional)">
                <input
                  type="text"
                  value={numeroNota.valor}
                  onChange={(e) => numeroNota.onChange(e.target.value)}
                  className={CLASSE_ENTRADA}
                />
              </Campo>
            )}
          </>
        ) : (
          <p className="text-texto-secundario mx-0.5 text-[13px]">
            Cadastre a empresa em Ajustes para lançar com nota.
          </p>
        ))}
    </>
  )
}
