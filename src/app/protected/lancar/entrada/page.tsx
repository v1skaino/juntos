import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CampoValor } from '@/shared/components/contas/campo-valor'
import { ConfirmarExclusao } from '@/shared/components/contas/confirmar-exclusao'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { diaMes } from '@/app/protected/contas/textos'
import {
  BOTAO_PRINCIPAL,
  BOTAO_SECUNDARIO,
  Cabecalho,
  Campo,
  CLASSE_ENTRADA,
  ordem,
} from '@/shared/components/contas/formulario'
import { CamposComuns, NotaFiscal } from './campos-da-entrada'
import { useLancarEntrada } from './hook'

function FormularioDeEntrada() {
  const tela = useLancarEntrada()
  const [confirmandoApagar, setConfirmandoApagar] = useState(false)

  if (tela.saindo && !tela.original) return null

  if (tela.naoEncontrada) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col px-5 pt-1 pb-10">
        <Cabecalho titulo="Editar entrada" onVoltar={tela.voltar} />
        <div className="entra mt-[176px] flex flex-col gap-3" style={ordem(1)}>
          <p className="text-[15px]">Essa entrada não existe mais.</p>
          <Link to="/contas?aba=entradas" className="text-forte min-h-11 text-[15px] font-medium">
            Ver as entradas
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-5 pt-1 pb-10">
      <Cabecalho titulo={tela.titulo} onVoltar={tela.voltar} />

      <div className="entra mt-[18px]" style={ordem(1)}>
        <CampoValor valor={tela.valor} onChange={tela.setValor} rotulo="Valor" grande />
      </div>

      <div className="entra mt-[60px]" style={ordem(2)}>
        <CamposComuns
          opcoes={tela.opcoes}
          descricao={tela.descricao}
          onDescricao={tela.setDescricao}
          dono={tela.dono}
          onDono={tela.setDono}
          categoriaId={tela.categoriaId}
          onCategoria={tela.setCategoriaId}
        />
        <Campo rotulo={tela.data === tela.hoje ? `Data · Hoje, ${diaMes(tela.hoje)}` : 'Data'}>
          <input
            type="date"
            value={tela.data}
            onChange={(e) => tela.setData(e.target.value)}
            className={CLASSE_ENTRADA}
          />
        </Campo>
        <NotaFiscal
          opcoes={tela.opcoes}
          comNota={tela.comNota}
          onComNota={tela.setComNota}
          empresaId={tela.empresaId}
          onEmpresa={tela.setEmpresaId}
          numeroNota={{ valor: tela.numeroNota, onChange: tela.setNumeroNota }}
        />
      </div>

      <div className="entra mt-[18px] flex flex-col" style={ordem(3)}>
        <button
          type="button"
          disabled={!tela.podeSalvar || tela.salvar.ocupado}
          onClick={() => void tela.salvar.executar()}
          className={BOTAO_PRINCIPAL}
        >
          Salvar entrada
        </button>
        <ErroDaAcao erro={tela.salvar.erro} />

        {tela.original && (
          <>
            <button type="button" onClick={tela.repetir} className={`${BOTAO_SECUNDARIO} mt-2.5`}>
              Repetir
            </button>
            <div className="mt-3.5 flex flex-col items-center">
              <button
                type="button"
                disabled={tela.apagar.ocupado}
                onClick={() => setConfirmandoApagar(true)}
                className="text-vencida min-h-11 font-medium"
              >
                Apagar entrada
              </button>
              <ErroDaAcao erro={tela.apagar.erro} />
            </div>
          </>
        )}
      </div>

      <ConfirmarExclusao
        aberto={confirmandoApagar}
        texto={`Apagar ${tela.original?.descricao ?? 'a entrada'}?`}
        onConfirmar={() => {
          setConfirmandoApagar(false)
          void tela.apagar.executar()
        }}
        onCancelar={() => setConfirmandoApagar(false)}
      />
    </main>
  )
}

// Lançar, editar ou repetir uma entrada (`docs/prototipos/empresa.html`, "2.
// Entrada com nota"): valor grande nas ondas, descrição, de quem é,
// categoria, data e o interruptor "Com nota fiscal" (empresa e número da
// nota, opcional). O formulário recomeça quando a busca muda (ex.: "Repetir"
// troca `?editar=` por `?repetir=` sem sair da rota).
export function LancarEntradaPage() {
  const [busca] = useSearchParams()
  return <FormularioDeEntrada key={busca.toString()} />
}
