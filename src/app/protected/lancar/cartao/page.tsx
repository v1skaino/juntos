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
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { Pilulas } from '@/shared/components/contas/pilulas'
import { cn } from '@/shared/utils/cn'
import { useLancarCartaoPage } from './hook'

// Prévia do cartão no topo: acompanha apelido, cor, dono e os 4 números.
function PreviaDoCartao({
  apelido,
  cor,
  dono,
  final4,
}: {
  apelido: string
  cor: string
  dono: string
  final4: string
}) {
  return (
    <div
      data-testid="previa-cartao"
      data-cor={cor}
      style={{
        backgroundColor: cor,
        backgroundImage: 'linear-gradient(135deg, rgba(255,255,255,0), rgba(0,0,0,0.25))',
      }}
      className="flex h-[120px] flex-col justify-between rounded-[18px] p-4 text-white shadow-lg"
    >
      <div className="font-medium">{apelido || 'Apelido do cartão'}</div>
      <div className="flex justify-between text-[13px]">
        <span>{dono}</span>
        {final4 && <span>•••• {final4}</span>}
      </div>
    </div>
  )
}

// Lançar ou editar cartão (`docs/prototipos/cadastro.html`, "3. Novo cartão").
export function LancarCartaoPage() {
  const [params] = useSearchParams()
  // Trocar de cartão na mesma rota recomeça o formulário.
  return <FormularioCartao key={params.get('editar') ?? ''} />
}

function FormularioCartao() {
  const tela = useLancarCartaoPage()

  if (tela.naoEncontrado) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col px-5 pt-1 pb-10">
        <Cabecalho titulo="Editar cartão" onVoltar={tela.voltar} />
        <div className="entra mt-[176px] flex flex-col gap-3" style={ordem(1)}>
          <p className="text-[15px]">Esse cartão não existe mais.</p>
          <Link to="/cartoes" className="text-forte min-h-11 text-[15px] font-medium">
            Ver os cartões
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-5 pt-1 pb-10">
      <Cabecalho titulo={tela.titulo} onVoltar={tela.voltar} />

      <div className="entra mt-[26px]" style={ordem(1)}>
        <PreviaDoCartao
          apelido={tela.apelido}
          cor={tela.cor}
          dono={tela.nomeDoDono}
          final4={tela.final4}
        />
      </div>

      <div className="entra mt-6" style={ordem(2)}>
        <Campo rotulo="Apelido">
          <input
            type="text"
            value={tela.apelido}
            onChange={(e) => tela.setApelido(e.target.value)}
            className={CLASSE_ENTRADA}
          />
        </Campo>

        <RotuloDaFileira>Cor</RotuloDaFileira>
        <div role="group" aria-label="Cor" className="flex flex-wrap gap-2">
          {tela.cores.map(({ cor, nome }) => {
            const ativa = cor.toLowerCase() === tela.cor.toLowerCase()
            return (
              <button
                key={cor}
                type="button"
                aria-label={nome}
                aria-pressed={ativa}
                onClick={() => tela.setCor(cor)}
                className="flex size-11 items-center justify-center"
              >
                <span
                  style={{ backgroundColor: cor }}
                  className={cn(
                    'size-[30px] rounded-full',
                    ativa && 'ring-forte ring-offset-fundo ring-2 ring-offset-[3px]',
                  )}
                />
              </button>
            )
          })}
        </div>

        <RotuloDaFileira>Dono</RotuloDaFileira>
        <Pilulas opcoes={tela.opcoesDono} valor={tela.dono} onChange={tela.setDono} />

        <div className="flex gap-2.5">
          <Campo rotulo="Fecha dia" className="min-w-0 flex-1">
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              value={tela.fechaTexto}
              onChange={(e) => tela.setFechaTexto(e.target.value)}
              className={CLASSE_ENTRADA}
            />
          </Campo>
          <Campo rotulo="Vence dia" className="min-w-0 flex-1">
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              value={tela.venceTexto}
              onChange={(e) => tela.setVenceTexto(e.target.value)}
              className={CLASSE_ENTRADA}
            />
          </Campo>
        </div>

        <div className="mt-2.5">
          <CampoValor valor={tela.limite} onChange={tela.setLimite} rotulo="Limite" />
        </div>

        <Campo
          rotulo="4 últimos números (opcional)"
          dica="Só para reconhecer o cartão. Nunca peça o número inteiro."
        >
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={tela.final4}
            onChange={(e) => tela.setFinal4(e.target.value)}
            className={CLASSE_ENTRADA}
          />
        </Campo>
      </div>

      <div className="entra" style={ordem(3)}>
        <BotaoSalvar ocupado={tela.salvando} onClick={() => void tela.tocarSalvar()}>
          {tela.salvando ? 'Salvando…' : 'Salvar cartão'}
        </BotaoSalvar>
        <ErroDaAcao erro={tela.erro} />
      </div>
    </main>
  )
}
