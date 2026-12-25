import { Link, useSearchParams } from 'react-router-dom'
import { CamposComuns, NotaFiscal } from '@/app/protected/lancar/entrada/campos-da-entrada'
import {
  BOTAO_PRINCIPAL,
  BOTAO_SECUNDARIO,
  Cabecalho,
  Campo,
  CLASSE_ENTRADA,
  ordem,
} from '@/shared/components/contas/formulario'
import { CampoValor } from '@/shared/components/contas/campo-valor'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { PerguntaEscopo } from '@/shared/components/contas/pergunta-escopo'
import { useLancarRecebimento } from './hook'

function FormularioDeRecebimento() {
  const tela = useLancarRecebimento()

  if (tela.saindo && !tela.original) return null

  if (tela.naoEncontrado) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col px-5 pt-1 pb-10">
        <Cabecalho titulo="Editar recebimento" onVoltar={tela.voltar} />
        <div className="entra mt-[176px] flex flex-col gap-3" style={ordem(1)}>
          <p className="text-[15px]">Esse recebimento não existe mais.</p>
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
        {tela.naoVem && (
          <p className="text-texto-secundario mt-2 text-xs">Este mês está marcado como não vem.</p>
        )}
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
        <Campo rotulo="Todo dia" dica="Passou do dia sem receber, aparece como atrasado.">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={31}
            value={tela.diaTexto}
            onChange={(e) => tela.setDiaTexto(e.target.value)}
            className={CLASSE_ENTRADA}
          />
        </Campo>
        <NotaFiscal
          opcoes={tela.opcoes}
          comNota={tela.comNota}
          onComNota={tela.setComNota}
          empresaId={tela.empresaId}
          onEmpresa={tela.setEmpresaId}
        />
      </div>

      <div className="entra mt-[18px] flex flex-col" style={ordem(3)}>
        <button
          type="button"
          disabled={!tela.podeSalvar || tela.salvar.ocupado}
          onClick={tela.pedirSalvar}
          className={BOTAO_PRINCIPAL}
        >
          Salvar recebimento
        </button>
        <ErroDaAcao erro={tela.salvar.erro} />

        {tela.original && (
          <>
            <button
              type="button"
              disabled={tela.pausar.ocupado}
              onClick={() => void tela.pausar.executar()}
              className={`${BOTAO_SECUNDARIO} mt-2.5`}
            >
              {tela.pausado ? 'Retomar' : 'Pausar'}
            </button>
            <ErroDaAcao erro={tela.pausar.erro} />
            <div className="mt-3.5 flex flex-col items-center">
              <button
                type="button"
                disabled={tela.apagar.ocupado}
                onClick={tela.pedirApagar}
                className="text-vencida min-h-11 font-medium"
              >
                Apagar recebimento
              </button>
              <ErroDaAcao erro={tela.apagar.erro} />
            </div>
          </>
        )}
      </div>

      {tela.pergunta && (
        <PerguntaEscopo
          mudancas={
            tela.pergunta.tipo === 'editar'
              ? tela.pergunta.mudancas
              : [`Apagar ${tela.original?.descricao ?? 'o recebimento'}`]
          }
          onEscolher={tela.escolherEscopo}
          onCancelar={tela.cancelarPergunta}
        />
      )}
    </main>
  )
}

// Lançar ou editar um recebimento fixo (cliente que paga todo mês), na mesma
// linguagem da nova entrada: valor nas ondas, descrição, de quem é,
// categoria, dia do mês e empresa opcional ("Com nota fiscal"). Na edição,
// "Pausar"/"Retomar" e "Apagar recebimento"; salvar uma mudança ou apagar
// pergunta o escopo ("Só este mês" / "Este e os próximos" / "Todos os
// meses").
export function LancarRecebimentoPage() {
  const [busca] = useSearchParams()
  return <FormularioDeRecebimento key={busca.toString()} />
}
