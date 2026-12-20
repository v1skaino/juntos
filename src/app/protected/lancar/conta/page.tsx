import { Link, useSearchParams } from 'react-router-dom'
import {
  BotaoSalvar,
  Cabecalho,
  Campo,
  CLASSE_ENTRADA,
  ordem,
  RotuloDaFileira,
} from '@/shared/components/contas/formulario'
import { CampoValor } from '@/shared/components/contas/campo-valor'
import { EscolherPessoa } from '@/shared/components/contas/escolher-pessoa'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { PerguntaEscopo } from '@/shared/components/contas/pergunta-escopo'
import { Pilulas } from '@/shared/components/contas/pilulas'
import { SeletorSegmentado } from '@/shared/components/contas/seletor-segmentado'
import { useLancarContaPage, type TipoConta } from './hook'

const TIPOS: { valor: TipoConta; rotulo: string }[] = [
  { valor: 'avista', rotulo: 'À vista' },
  { valor: 'parcelada', rotulo: 'Parcelada' },
  { valor: 'assinatura', rotulo: 'Assinatura' },
]

// Lançar ou editar conta ou compra (`docs/prototipos/cadastro.html`, "2. Nova
// conta"): valor grande nas ondas, tipo, descrição, parcelas, de quem é,
// categoria, pagamento, data com a explicação ao vivo e "Emprestado para".
export function LancarContaPage() {
  const [params] = useSearchParams()
  // Trocar de conta (ou de parcela) na mesma rota recomeça o formulário.
  return <FormularioConta key={`${params.get('editar')}|${params.get('indice')}`} />
}

function FormularioConta() {
  const tela = useLancarContaPage()

  if (tela.naoEncontrada) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col px-5 pt-1 pb-10">
        <Cabecalho titulo="Editar conta" onVoltar={tela.voltar} />
        <div className="entra mt-[176px] flex flex-col gap-3" style={ordem(1)}>
          <p className="text-[15px]">Essa conta não existe mais.</p>
          <Link to="/contas" className="text-forte min-h-11 text-[15px] font-medium">
            Ver as contas
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-5 pt-1 pb-10">
      <Cabecalho titulo={tela.titulo} onVoltar={tela.voltar} />

      <div className="entra mt-[18px]" style={ordem(1)}>
        <CampoValor
          valor={tela.valor}
          onChange={tela.setValor}
          rotulo={tela.rotuloDoValor}
          grande
        />
      </div>

      <div className="entra mt-[72px]" style={ordem(2)}>
        <SeletorSegmentado<TipoConta> opcoes={TIPOS} valor={tela.tipo} onChange={tela.setTipo} />

        <Campo rotulo="Descrição">
          <input
            type="text"
            value={tela.descricao}
            onChange={(e) => tela.setDescricao(e.target.value)}
            className={CLASSE_ENTRADA}
          />
        </Campo>

        {tela.comTotal && (
          <div className="mt-2.5">
            <CampoValor valor={tela.total} onChange={tela.setTotal} rotulo="Total da compra" />
          </div>
        )}

        {tela.tipo === 'parcelada' && (
          <div className="flex gap-2.5">
            <Campo rotulo="Parcelas" dica={tela.textoParcelas} className="min-w-0 flex-1">
              <input
                type="number"
                inputMode="numeric"
                min={2}
                value={tela.parcelasTexto}
                onChange={(e) => tela.setParcelasTexto(e.target.value)}
                className={CLASSE_ENTRADA}
              />
            </Campo>
            <Campo rotulo="Já paguei" dica={tela.textoJaPaguei} className="min-w-0 flex-1">
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={tela.jaPagasTexto}
                onChange={(e) => tela.setJaPagasTexto(e.target.value)}
                className={CLASSE_ENTRADA}
              />
            </Campo>
          </div>
        )}
      </div>

      <div className="entra" style={ordem(3)}>
        <RotuloDaFileira>De quem é</RotuloDaFileira>
        <Pilulas opcoes={tela.opcoesDono} valor={tela.dono} onChange={tela.setDono} />

        <RotuloDaFileira>Categoria</RotuloDaFileira>
        <Pilulas
          opcoes={tela.opcoesCategoria}
          valor={tela.categoriaId}
          onChange={tela.escolherCategoria}
        />

        <RotuloDaFileira>Pagamento</RotuloDaFileira>
        <Pilulas opcoes={tela.opcoesPagamento} valor={tela.cartaoId} onChange={tela.setCartaoId} />

        <Campo rotulo={tela.rotuloDaData} dica={tela.explicacao}>
          <input
            type="date"
            value={tela.data}
            onChange={(e) => {
              if (e.target.value) tela.setData(e.target.value)
            }}
            className={CLASSE_ENTRADA}
          />
        </Campo>

        <RotuloDaFileira>Emprestado para (opcional)</RotuloDaFileira>
        <EscolherPessoa
          valor={tela.emprestadoPara}
          onChange={tela.setEmprestadoPara}
          permitirNova
        />
      </div>

      <div className="entra" style={ordem(4)}>
        <BotaoSalvar ocupado={tela.salvando} onClick={() => void tela.tocarSalvar()}>
          {tela.salvando ? 'Salvando…' : 'Salvar conta'}
        </BotaoSalvar>
        <ErroDaAcao erro={tela.erro} />
      </div>

      {tela.perguntando && (
        <PerguntaEscopo
          mudancas={tela.mudancas}
          onEscolher={(escopo) => void tela.escolherEscopo(escopo)}
          onCancelar={tela.cancelarEscopo}
          escopos={tela.escopos}
        />
      )}
    </main>
  )
}
