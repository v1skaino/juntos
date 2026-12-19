import { useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/utils/cn'

export type OpcaoPilula<T extends string> = {
  valor: T
  rotulo: string
}

export type NovaPilula = {
  /** Rótulo da pílula de criar (ex.: "+ Nova pessoa"), mostrado sem busca. */
  rotulo: string
  onCriar(nome: string): void
}

export type PilulasProps<T extends string> = {
  opcoes: OpcaoPilula<T>[]
  valor: T | null
  onChange(v: T): void
  /** Opcional: permite criar uma opção nova, evitando duplicar. */
  novo?: NovaPilula
  /** Mostra o campo de busca, que filtra as pílulas ao digitar. */
  buscar?: boolean
}

// Escolha única em pílulas (faixa branca com inset, ativa preenchida na cor
// forte). Com `buscar`, mostra um campo que filtra as pílulas ao digitar; com
// `novo` e uma busca sem nenhuma pílula igual, sugere criar com esse nome em
// vez da pílula estática, evitando cadastrar duplicada. Sem busca (ou com ela
// vazia), a pílula estática de `novo` abre um campo para digitar o nome.
export function Pilulas<T extends string>({
  opcoes,
  valor,
  onChange,
  novo,
  buscar = false,
}: PilulasProps<T>) {
  const [busca, setBusca] = useState('')
  const [criandoNovo, setCriandoNovo] = useState(false)
  const [nomeNovo, setNomeNovo] = useState('')
  const campoNovoRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (criandoNovo) campoNovoRef.current?.focus()
  }, [criandoNovo])

  const buscaNormalizada = busca.trim().toLowerCase()
  const filtradas =
    buscar && buscaNormalizada
      ? opcoes.filter((o) => o.rotulo.toLowerCase().includes(buscaNormalizada))
      : opcoes
  const existeIgual = opcoes.some((o) => o.rotulo.toLowerCase() === buscaNormalizada)

  function confirmarNovo() {
    const nome = nomeNovo.trim()
    if (nome === '') return
    novo?.onCriar(nome)
    setCriandoNovo(false)
    setNomeNovo('')
  }

  return (
    <div className="flex flex-col gap-2">
      {buscar && (
        <input
          type="text"
          aria-label="Buscar"
          placeholder={novo ? 'Buscar ou criar' : 'Buscar'}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="ring-divisoria min-h-11 rounded-full bg-white px-4 text-sm ring-1 ring-inset"
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        {filtradas.map((opcao) => {
          const ativo = opcao.valor === valor
          return (
            <button
              key={opcao.valor}
              type="button"
              aria-pressed={ativo}
              onClick={() => onChange(opcao.valor)}
              className={cn(
                'min-h-11 rounded-full px-3 text-sm',
                ativo
                  ? 'bg-forte text-white'
                  : 'text-forte ring-divisoria bg-white ring-1 ring-inset',
              )}
            >
              {opcao.rotulo}
            </button>
          )
        })}

        {novo && buscar && buscaNormalizada !== '' && !existeIgual && (
          <button
            type="button"
            onClick={() => novo.onCriar(busca.trim())}
            className="text-forte ring-divisoria min-h-11 rounded-full bg-white px-3 text-sm ring-1 ring-inset"
          >
            + Nova {busca.trim()}
          </button>
        )}

        {novo && (!buscar || buscaNormalizada === '') && !criandoNovo && (
          <button
            type="button"
            onClick={() => setCriandoNovo(true)}
            className="text-forte ring-divisoria min-h-11 rounded-full bg-white px-3 text-sm ring-1 ring-inset"
          >
            {novo.rotulo}
          </button>
        )}

        {novo && criandoNovo && (
          <span className="ring-divisoria flex min-h-11 items-center gap-1 rounded-full bg-white pr-1 pl-3 ring-1 ring-inset">
            <input
              ref={campoNovoRef}
              type="text"
              aria-label="Nome"
              value={nomeNovo}
              onChange={(e) => setNomeNovo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  confirmarNovo()
                }
              }}
              className="min-w-0 text-sm outline-none"
            />
            <button
              type="button"
              aria-label="Confirmar"
              onClick={confirmarNovo}
              className="bg-forte flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-full text-sm text-white"
            >
              ✓
            </button>
          </span>
        )}
      </div>
    </div>
  )
}
