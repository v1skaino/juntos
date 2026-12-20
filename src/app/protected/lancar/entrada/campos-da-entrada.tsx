import { Pilulas } from '@/shared/components/contas/pilulas'
import { Campo, CLASSE_ENTRADA, RotuloDaFileira } from '@/shared/components/contas/formulario'
import { cn } from '@/shared/utils/cn'
import type { OpcoesDaEntrada } from './opcoes'

// Campos que só a entrada e o recebimento fixo têm (`docs/prototipos/empresa.html`,
// "2. Entrada com nota"): descrição + de quem é + categoria de entrada, e o
// interruptor "Com nota fiscal". As peças gerais (cabeçalho, campo, botões)
// vêm de `@/shared/components/contas/formulario`.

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
