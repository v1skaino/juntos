import type { CSSProperties } from 'react'
import { useCartoesPage, type TomDaSituacao } from '@/app/protected/cartoes/hook'
import { BarraDeLimite } from '@/shared/components/contas/barra-de-limite'
import { ConviteVazio } from '@/shared/components/contas/convite-vazio'
import { ValorGrande } from '@/shared/components/contas/valor-grande'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import { cn } from '@/shared/utils/cn'

const COR_DA_SITUACAO: Record<TomDaSituacao, string> = {
  neutro: 'text-texto-secundario',
  vencida: 'text-vencida',
  paga: 'text-paga',
}

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

// Lista de cartões: total das faturas do mês e limite livre somado nas
// ondas; cada cartão com a fatura do mês e a barra do limite; arquivados no
// fim. Protótipo: `docs/prototipos/cartoes.html` ("1. Lista de cartões").
export function CartoesPage() {
  const {
    mes,
    nomeDoMes,
    totalDasFaturas,
    limiteLivre,
    ativos,
    arquivados,
    vazio,
    novoCartao,
    abrirFatura,
  } = useCartoesPage()

  return (
    <main className="mx-auto w-full max-w-[480px] px-[22px] pt-[18px] pb-10">
      <div className="entra flex items-center justify-between text-white" style={ordem(0)}>
        <h1 className="text-xl font-semibold">Cartões</h1>
        <button
          type="button"
          onClick={novoCartao}
          className="text-forte min-h-11 rounded-full bg-white px-3 text-[13px] font-medium"
        >
          + Novo cartão
        </button>
      </div>

      {vazio ? (
        <div className="entra pt-[120px]" style={ordem(1)}>
          <ConviteVazio
            texto="Nenhum cartão cadastrado ainda."
            rotuloBotao="Cadastrar o primeiro cartão"
            onLancar={novoCartao}
          />
        </div>
      ) : (
        <>
          <div className="entra mt-4" style={ordem(1)}>
            <ValorGrande rotulo={`Faturas de ${nomeDoMes}`} valor={totalDasFaturas} />
            <p className="mt-1.5 text-[13px] text-white">
              {formatarReais(limiteLivre)} de limite livre no total
            </p>
          </div>

          <div className="h-24" />

          <section className="entra" style={ordem(2)} aria-label="Cartões ativos">
            {ativos.map(({ cartao, detalhe, situacao, fatura, limite }, indice) => (
              <button
                key={cartao.id}
                type="button"
                onClick={() => abrirFatura(cartao.id, fatura.mes)}
                className={cn(
                  'block min-h-11 w-full pt-3 pb-3.5 text-left',
                  indice > 0 && 'border-divisoria border-t',
                )}
              >
                <div className="flex items-center gap-3">
                  <span
                    data-testid="chip-do-cartao"
                    className="h-4 w-[22px] flex-none rounded"
                    style={{ background: cartao.cor }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{cartao.apelido}</div>
                    <div className="text-texto-secundario text-xs">{detalhe}</div>
                  </div>
                  <span className={cn('text-xs', COR_DA_SITUACAO[situacao.tom])}>
                    {situacao.texto}
                  </span>
                  <span aria-hidden="true" className="text-texto-secundario text-xl">
                    ›
                  </span>
                </div>
                <div className="text-texto-secundario mt-2 mb-1 ml-[34px] flex justify-between text-xs">
                  <span>
                    Fatura <b className="text-forte font-semibold">{formatarReais(fatura.total)}</b>
                  </span>
                  <span>
                    {formatarReais(limite.disponivel)} livres de {formatarReais(limite.limite)}
                  </span>
                </div>
                <div className="ml-[34px]">
                  <BarraDeLimite usado={limite.usado} limite={limite.limite} />
                </div>
              </button>
            ))}
          </section>

          {arquivados.length > 0 && (
            <section className="entra border-divisoria border-t py-3.5" style={ordem(3)}>
              <h2 className="mb-1.5 text-[15px] font-semibold">Arquivados</h2>
              {arquivados.map((cartao) => (
                <button
                  key={cartao.id}
                  type="button"
                  onClick={() => abrirFatura(cartao.id, mes)}
                  className="text-texto-secundario block min-h-11 w-full text-left text-xs"
                >
                  {cartao.apelido} (sem compras novas)
                </button>
              ))}
            </section>
          )}
        </>
      )}
    </main>
  )
}
