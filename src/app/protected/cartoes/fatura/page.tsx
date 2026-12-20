import { useState, type CSSProperties } from 'react'
import { nomeDoMes } from '@/app/protected/cartoes/formatos'
import { AjustarValor } from '@/app/protected/cartoes/fatura/ajustar-valor'
import { useFaturaPage } from '@/app/protected/cartoes/fatura/hook'
import { PagarFatura } from '@/app/protected/cartoes/fatura/pagar-fatura'
import { useAvisoDesfazer } from '@/shared/components/contas/aviso-desfazer'
import { ConfirmarExclusao } from '@/shared/components/contas/confirmar-exclusao'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import { cn } from '@/shared/utils/cn'

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

// A fatura de um cartão num mês (é também o detalhe do cartão): troca de mês
// pelas setas, total e situação nas ondas, "Pagar fatura" / "Ajustar valor",
// itens com a etiqueta do dono, total por pessoa e quanto do limite está
// emprestado. Protótipo: `docs/prototipos/cartoes.html` ("2. Fatura").
export function FaturaPage() {
  const {
    mes,
    tituloDoMes,
    carregada,
    acao,
    hoje,
    voltar,
    editarCartao,
    mesAnterior,
    mesSeguinte,
    abrirAcao,
    fecharAcao,
    pagar,
    ajustar,
    desmarcar,
    arquivar,
  } = useFaturaPage()
  const { avisarExclusao } = useAvisoDesfazer()
  const [confirmando, setConfirmando] = useState(false)

  if (!carregada) {
    return (
      <main className="mx-auto w-full max-w-[480px] px-[22px] pt-[18px] pb-10">
        <div className="entra flex flex-col items-start gap-4 text-white">
          <p className="text-lg font-medium">Cartão não encontrado.</p>
          <button
            type="button"
            onClick={voltar}
            className="text-forte min-h-11 rounded-2xl bg-white px-5 font-medium"
          >
            Voltar para os cartões
          </button>
        </div>
      </main>
    )
  }

  const { cartao, fatura, situacao, itens, porPessoa, emprestado } = carregada

  if (acao === 'ajustar') {
    return (
      <AjustarValor
        nomeDoMes={nomeDoMes(mes)}
        fatura={fatura}
        ajustar={ajustar}
        onVoltar={fecharAcao}
      />
    )
  }

  if (acao === 'pagar') {
    return (
      <PagarFatura
        cartao={cartao}
        fatura={fatura}
        hoje={hoje}
        pagar={pagar}
        onVoltar={fecharAcao}
      />
    )
  }

  const paga = fatura.status === 'paga'

  return (
    <main className="mx-auto w-full max-w-[480px] px-[22px] pt-[18px] pb-10">
      <div className="entra flex items-center justify-between text-white" style={ordem(0)}>
        <button
          type="button"
          aria-label="Voltar para os cartões"
          onClick={voltar}
          className="flex min-h-11 min-w-11 items-center text-[22px]"
        >
          ‹
        </button>
        <h1 className="truncate font-medium">{cartao.apelido}</h1>
        <button
          type="button"
          onClick={editarCartao}
          className="min-h-11 min-w-11 text-right text-[13px]"
        >
          Editar
        </button>
      </div>

      <div className="entra mt-3.5 text-white" style={ordem(1)}>
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Fatura anterior"
            onClick={mesAnterior}
            className="flex min-h-11 min-w-11 items-center text-[22px]"
          >
            ‹
          </button>
          <span className="text-sm">{tituloDoMes}</span>
          <button
            type="button"
            aria-label="Próxima fatura"
            onClick={mesSeguinte}
            className="flex min-h-11 min-w-11 items-center justify-end text-[22px]"
          >
            ›
          </button>
        </div>
        <p className="mt-1 text-center text-[34px] leading-tight font-semibold">
          {formatarReais(fatura.total)}
        </p>
        <p className="mt-1 text-center text-[13px]">
          {situacao.tom === 'neutro' ? (
            situacao.texto
          ) : (
            <span
              className={cn(
                'rounded-full bg-white px-2.5 py-0.5 font-medium',
                situacao.tom === 'paga' ? 'text-paga' : 'text-vencida',
              )}
            >
              {situacao.texto}
            </span>
          )}
        </p>
      </div>

      <div className="h-[70px]" />

      <div className="entra" style={ordem(2)}>
        {paga ? (
          <div>
            <button
              type="button"
              disabled={desmarcar.ocupado}
              onClick={() => setConfirmando(true)}
              className="text-forte ring-divisoria min-h-[50px] w-full rounded-2xl bg-white font-medium ring-1 ring-inset"
            >
              Desmarcar pagamento
            </button>
            <ErroDaAcao erro={desmarcar.erro} />
          </div>
        ) : (
          <div className="flex gap-2.5">
            {fatura.total > 0 && (
              <button
                type="button"
                onClick={() => abrirAcao('pagar')}
                className="bg-forte min-h-[50px] flex-1 rounded-2xl font-medium text-white"
              >
                Pagar fatura
              </button>
            )}
            <button
              type="button"
              onClick={() => abrirAcao('ajustar')}
              className="text-forte ring-divisoria min-h-[50px] flex-1 rounded-2xl bg-white font-medium ring-1 ring-inset"
            >
              Ajustar valor
            </button>
          </div>
        )}
      </div>

      <section className="entra mt-1.5 py-3.5" style={ordem(3)} aria-label="Itens da fatura">
        {itens.length === 0 ? (
          <p className="text-texto-secundario py-2 text-sm">Nenhuma compra nesta fatura.</p>
        ) : (
          <ul>
            {itens.map((item, indice) => (
              <li
                key={item.chave}
                className={cn(
                  'flex items-center gap-2.5 py-[9px] text-[15px]',
                  indice > 0 && 'border-divisoria border-t',
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate">{item.nome}</div>
                  <div className="text-texto-secundario text-xs">{item.detalhe}</div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {item.etiquetas.map((etiqueta) => (
                    <span
                      key={etiqueta}
                      className="bg-divisoria text-forte rounded-full px-2 py-0.5 text-[11px]"
                    >
                      {etiqueta}
                    </span>
                  ))}
                </div>
                <div className={cn('w-[88px] text-right', item.estorno && 'text-paga')}>
                  {formatarReais(item.valor)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {porPessoa.length > 0 && (
        <section
          className="entra border-divisoria border-t py-3.5"
          style={ordem(4)}
          aria-label="Total por pessoa"
        >
          <ul>
            {porPessoa.map((linha, indice) => (
              <li
                key={linha.chave}
                className={cn(
                  'flex items-center gap-2.5 py-[9px] text-[15px]',
                  indice > 0 && 'border-divisoria border-t',
                )}
              >
                <span className="text-texto-secundario flex-1 text-xs">{linha.rotulo}</span>
                <span>{formatarReais(linha.valor)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {emprestado.total > 0 && (
        <section
          className="entra border-divisoria border-t py-3.5"
          style={ordem(5)}
          aria-label="Limite emprestado"
        >
          <h2 className="mb-1.5 text-[15px] font-semibold">
            {formatarReais(emprestado.total)} do limite estão emprestados
          </h2>
          <ul>
            {emprestado.porPessoa.map((linha, indice) => (
              <li
                key={linha.chave}
                className={cn(
                  'flex items-center gap-2.5 py-[9px] text-[15px]',
                  indice > 0 && 'border-divisoria border-t',
                )}
              >
                <span className="text-texto-secundario flex-1 text-xs">{linha.rotulo}</span>
                <span>{formatarReais(linha.valor)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="entra border-divisoria border-t py-3.5" style={ordem(6)}>
        <button
          type="button"
          disabled={arquivar.ocupado}
          onClick={() => void arquivar.executar()}
          className="text-texto-secundario min-h-11 text-sm font-medium"
        >
          {cartao.arquivadoEm ? 'Desarquivar cartão' : 'Arquivar cartão'}
        </button>
        <ErroDaAcao erro={arquivar.erro} />
      </section>

      <ConfirmarExclusao
        aberto={confirmando}
        titulo="Desmarcar pagamento"
        rotuloConfirmar="Desmarcar"
        texto="Desmarcar o pagamento desta fatura?"
        onConfirmar={async () => {
          setConfirmando(false)
          const ok = await desmarcar.executar()
          if (ok) avisarExclusao('Pagamento desmarcado')
        }}
        onCancelar={() => setConfirmando(false)}
      />
    </main>
  )
}
