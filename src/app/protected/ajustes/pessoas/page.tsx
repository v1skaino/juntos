import { useState, type CSSProperties } from 'react'
import { Cabecalho, BOTAO_PRINCIPAL, CAMPO } from '@/app/protected/dividas/pecas'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import type { Pessoa } from '@/shared/domain/contas/types'
import { cn } from '@/shared/utils/cn'
import { usePessoasPage } from './hook'

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

// Pessoas de fora do casal (as das dívidas e do "Emprestado para"): lista,
// renomear e cadastrar, sem duplicar nome.
export function PessoasPage() {
  const { pessoas, criar, renomear } = usePessoasPage()
  const [editando, setEditando] = useState<Pessoa | null>(null)
  const [nomeEditado, setNomeEditado] = useState('')
  const [nomeNovo, setNomeNovo] = useState('')

  function editar(pessoa: Pessoa) {
    renomear.limpar()
    setEditando(pessoa)
    setNomeEditado(pessoa.nome)
  }

  async function salvarNome() {
    if (!editando) return
    const ok = await renomear.executar(editando, nomeEditado)
    if (ok) setEditando(null)
  }

  async function adicionar() {
    const ok = await criar.executar(nomeNovo)
    if (ok) setNomeNovo('')
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-[22px] pt-[18px] pb-10">
      <Cabecalho titulo="Pessoas" voltarPara="/ajustes" />

      <section className="entra mt-[158px]" style={ordem(1)}>
        {pessoas.length === 0 && (
          <p className="text-texto-secundario py-3 text-sm">
            Nenhuma pessoa cadastrada. Cadastre quem pega emprestado com vocês ou a quem vocês
            devem.
          </p>
        )}
        <ul>
          {pessoas.map((pessoa) => (
            <li key={pessoa.id} className="border-divisoria py-2 not-first:border-t">
              {editando?.id === pessoa.id ? (
                <div className="flex flex-col gap-2 py-1">
                  <input
                    type="text"
                    aria-label={`Novo nome de ${pessoa.nome}`}
                    value={nomeEditado}
                    onChange={(e) => setNomeEditado(e.target.value)}
                    className={CAMPO}
                  />
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      disabled={renomear.ocupado}
                      onClick={() => void salvarNome()}
                      className={cn(BOTAO_PRINCIPAL, 'flex-1')}
                    >
                      Salvar
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditando(null)}
                      className="text-forte min-h-11 flex-1 font-medium"
                    >
                      Cancelar
                    </button>
                  </div>
                  <ErroDaAcao erro={renomear.erro} />
                </div>
              ) : (
                <div className="flex min-h-11 items-center gap-2 text-[15px]">
                  <span className="flex-1">{pessoa.nome}</span>
                  <button
                    type="button"
                    aria-label={`Renomear ${pessoa.nome}`}
                    onClick={() => editar(pessoa)}
                    className="text-forte min-h-11 px-2 text-[13px] font-medium"
                  >
                    Renomear
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="entra border-divisoria mt-2 border-t py-3.5" style={ordem(2)}>
        <h2 className="mb-1.5 text-[15px] font-semibold">Nova pessoa</h2>
        <div className="flex flex-col gap-2.5">
          <input
            type="text"
            aria-label="Nome da pessoa"
            placeholder="Ex.: Mãe da Yasmin"
            value={nomeNovo}
            onChange={(e) => setNomeNovo(e.target.value)}
            className={CAMPO}
          />
          <button
            type="button"
            disabled={criar.ocupado}
            onClick={() => void adicionar()}
            className={BOTAO_PRINCIPAL}
          >
            Adicionar
          </button>
          <ErroDaAcao erro={criar.erro} />
        </div>
      </section>
    </main>
  )
}
