import { useState } from 'react'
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
  /** Opcional: permite criar uma opção nova, com busca para evitar duplicar. */
  novo?: NovaPilula
}

// Escolha única em pílulas (faixa branca com inset, ativa preenchida na cor
// forte). Com `novo`, mostra um campo de busca: filtra as pílulas ao
// digitar e, sem nenhuma igual ao texto, sugere criar com esse nome em vez
// da pílula estática — evitando cadastrar duplicada.
export function Pilulas<T extends string>({ opcoes, valor, onChange, novo }: PilulasProps<T>) {
  const [busca, setBusca] = useState('')
  const buscaNormalizada = busca.trim().toLowerCase()
  const filtradas = buscaNormalizada
    ? opcoes.filter((o) => o.rotulo.toLowerCase().includes(buscaNormalizada))
    : opcoes
  const existeIgual = opcoes.some((o) => o.rotulo.toLowerCase() === buscaNormalizada)

  return (
    <div className="flex flex-col gap-2">
      <input
        type="text"
        aria-label="Buscar"
        placeholder={novo ? 'Buscar ou criar' : 'Buscar'}
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        className="ring-divisoria min-h-11 rounded-full bg-white px-4 text-sm ring-1 ring-inset"
      />
      <div className="flex flex-wrap gap-2">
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
        {novo && buscaNormalizada === '' && (
          <button
            type="button"
            onClick={() => novo.onCriar('')}
            className="text-forte ring-divisoria min-h-11 rounded-full bg-white px-3 text-sm ring-1 ring-inset"
          >
            {novo.rotulo}
          </button>
        )}
        {novo && buscaNormalizada !== '' && !existeIgual && (
          <button
            type="button"
            onClick={() => novo.onCriar(busca.trim())}
            className="text-forte ring-divisoria min-h-11 rounded-full bg-white px-3 text-sm ring-1 ring-inset"
          >
            + Nova {busca.trim()}
          </button>
        )}
      </div>
    </div>
  )
}
