import { Check } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { DefinicaoTema } from '@/shared/config/brand/temas'
import { cn } from '@/shared/utils/cn'
import { useAparenciaPage } from './hook'

// Espaço do topo (pose `topo`): a lista começa abaixo das curvas das ondas,
// já no fundo claro — nada fica sobre as curvas.
const ALTURA_DAS_ONDAS = 'mt-[176px]'

// Prévia do tema: as quatro ondas e o fundo, nas cores do próprio tema
// (é a única tela que mostra cores de outros temas, por isso lê os hex).
function PreviaOndas({ tema }: { tema: DefinicaoTema }) {
  const [onda1, onda2, onda3, onda4] = tema.onda

  return (
    <svg
      aria-hidden="true"
      data-previa
      viewBox="0 0 64 44"
      className="h-11 w-16 flex-none overflow-hidden rounded-xl"
    >
      <rect width="64" height="44" fill={onda1} />
      <path d="M0 13 Q8 10 16 13 T32 13 T48 13 T64 13 V44 H0 Z" fill={onda2} />
      <path d="M0 21 Q8 18.5 16 21 T32 21 T48 21 T64 21 V44 H0 Z" fill={onda3} />
      <path d="M0 29 Q8 27 16 29 T32 29 T48 29 T64 29 V44 H0 Z" fill={onda4} />
      <path d="M0 36 Q8 34.5 16 36 T32 36 T48 36 T64 36 V44 H0 Z" fill={tema.fundo} />
    </svg>
  )
}

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

export function AparenciaPage() {
  const { temas, salvando, erro, escolherTema } = useAparenciaPage()

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-5 pt-1 pb-10">
      <header className="entra flex min-h-11 items-center text-white" style={ordem(0)}>
        <Link
          to="/ajustes"
          aria-label="Voltar"
          className="-ml-3 flex size-11 items-center justify-center text-[22px]"
        >
          ‹
        </Link>
        <h1 className="flex-1 text-center font-medium">Aparência</h1>
        <span aria-hidden="true" className="size-11" />
      </header>

      <ul className={cn('entra flex flex-col', ALTURA_DAS_ONDAS)} style={ordem(1)}>
        {temas.map((tema) => (
          <li key={tema.id} className="border-divisoria border-b last:border-b-0">
            <button
              type="button"
              aria-pressed={tema.atual}
              disabled={salvando !== null}
              onClick={() => void escolherTema(tema.id)}
              className="flex min-h-16 w-full items-center gap-4 py-3 text-left"
            >
              <PreviaOndas tema={tema} />
              <span className="flex-1 text-[15px] font-medium">{tema.nome}</span>
              {tema.atual && <Check aria-hidden="true" className="text-forte size-5" />}
            </button>

            {erro?.tema === tema.id && (
              <p role="alert" className="text-vencida pb-3 text-sm">
                {erro.mensagem}
              </p>
            )}
          </li>
        ))}
      </ul>
    </main>
  )
}
