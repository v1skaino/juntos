import { useState, type CSSProperties, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAvisoDesfazer } from '@/shared/components/contas/aviso-desfazer'
import { ConfirmarExclusao } from '@/shared/components/contas/confirmar-exclusao'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { SeletorSegmentado } from '@/shared/components/contas/seletor-segmentado'
import type { Categoria } from '@/shared/domain/contas/types'
import { useCategoriasPage } from './hook'

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

export function CategoriasPage() {
  const { aba, setAba, categorias, ocupadoId, erro, renomear, alternarEsconder, apagar, criar } =
    useCategoriasPage()
  const { avisarExclusao } = useAvisoDesfazer()
  const [novoNome, setNovoNome] = useState('')
  const [confirmando, setConfirmando] = useState<Categoria | null>(null)

  async function handleCriar(evento: FormEvent) {
    evento.preventDefault()
    const nome = novoNome.trim()
    if (!nome) return
    const ok = await criar.executar(nome)
    if (ok) setNovoNome('')
  }

  function handleRenomear(categoria: Categoria, nome: string) {
    const novoNomeDigitado = nome.trim()
    if (novoNomeDigitado && novoNomeDigitado !== categoria.nome) {
      void renomear(categoria, novoNomeDigitado)
    }
  }

  async function handleConfirmarApagar() {
    if (!confirmando) return
    const categoria = confirmando
    const ok = await apagar(categoria)
    setConfirmando(null)
    if (ok) avisarExclusao('Categoria apagada')
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 pt-1 pb-10">
      <header className="entra flex min-h-11 items-center text-white" style={ordem(0)}>
        <Link
          to="/ajustes"
          aria-label="Voltar"
          className="-ml-3 flex size-11 items-center justify-center text-[22px]"
        >
          ‹
        </Link>
        <h1 className="flex-1 text-center font-medium">Categorias</h1>
        <span aria-hidden="true" className="size-11" />
      </header>

      <div className="entra mt-[176px]" style={ordem(1)}>
        <SeletorSegmentado
          opcoes={[
            { valor: 'gasto', rotulo: 'Gasto' },
            { valor: 'entrada', rotulo: 'Entrada' },
          ]}
          valor={aba}
          onChange={setAba}
        />
      </div>

      <ul className="entra bg-card flex flex-col rounded-[20px]" style={ordem(2)}>
        {categorias.map((categoria) => (
          <li
            key={categoria.id}
            className="border-divisoria flex flex-col border-t px-4 py-3 first:border-t-0"
          >
            <div className="flex items-center gap-3">
              <input
                defaultValue={categoria.nome}
                aria-label={`Nome da categoria ${categoria.nome}`}
                onBlur={(evento) => handleRenomear(categoria, evento.target.value)}
                disabled={ocupadoId === categoria.id}
                className="min-h-11 flex-1 bg-transparent text-[15px] outline-none"
              />
              {categoria.escondida && (
                <span className="text-texto-secundario text-xs">Escondida</span>
              )}
              <button
                type="button"
                disabled={ocupadoId === categoria.id}
                onClick={() => void alternarEsconder(categoria)}
                className="text-forte min-h-11 text-sm font-medium"
              >
                {categoria.escondida ? 'Mostrar' : 'Esconder'}
              </button>
              <button
                type="button"
                disabled={ocupadoId === categoria.id}
                onClick={() => setConfirmando(categoria)}
                className="text-vencida min-h-11 text-sm font-medium"
              >
                Apagar
              </button>
            </div>
            {erro?.id === categoria.id && <ErroDaAcao erro={erro.mensagem} />}
          </li>
        ))}
      </ul>

      <form
        onSubmit={(evento) => void handleCriar(evento)}
        className="entra flex gap-2.5"
        style={ordem(3)}
      >
        <input
          value={novoNome}
          onChange={(evento) => setNovoNome(evento.target.value)}
          placeholder="Nova categoria"
          aria-label="Nova categoria"
          className="ring-divisoria min-h-11 flex-1 rounded-2xl bg-white px-4 text-[15px] ring-1 ring-inset"
        />
        <button
          type="submit"
          disabled={criar.ocupado}
          className="bg-forte min-h-11 rounded-2xl px-4 text-sm font-medium text-white"
        >
          Adicionar
        </button>
      </form>
      <ErroDaAcao erro={criar.erro} />

      <ConfirmarExclusao
        aberto={confirmando !== null}
        texto={confirmando ? `Apagar a categoria "${confirmando.nome}"?` : ''}
        onConfirmar={() => void handleConfirmarApagar()}
        onCancelar={() => setConfirmando(null)}
      />
    </main>
  )
}
