import type { CSSProperties } from 'react'
import { ConviteVazio } from '@/shared/components/contas/convite-vazio'
import { SeletorMes } from '@/shared/components/contas/seletor-mes'
import { SeletorSegmentado } from '@/shared/components/contas/seletor-segmentado'
import { ValorGrande } from '@/shared/components/contas/valor-grande'
import { useResumoPage } from './hook'
import { Atencao } from './secoes/atencao'
import { Cartoes } from './secoes/cartoes'
import { Dividas } from './secoes/dividas'
import { Juros } from './secoes/juros'
import { PorCategoria } from './secoes/por-categoria'
import { QuemGastou } from './secoes/quem-gastou'
import { SaldoAcumulado } from './secoes/saldo-acumulado'

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

// Tela inicial: o mês do casal (ou de uma pessoa, ou do junto$) — saldo nas
// ondas do topo e, depois delas, as seções direto no fundo. Protótipo:
// docs/prototipos/resumo.html.
export function ResumoPage() {
  const {
    mes,
    setMes,
    visao,
    setVisao,
    opcoesVisao,
    resumo,
    cabecalho,
    atencao,
    cartoes,
    quemGastou,
    porCategoria,
    dividas,
    ano,
    vazia,
    lancarPrimeiraConta,
  } = useResumoPage()

  return (
    <main className="text-forte mx-auto w-full max-w-[480px] px-[22px] pt-[18px] tabular-nums">
      <header className="entra" style={ordem(0)}>
        <div className="flex items-center justify-between text-white">
          {/* O logo é só a marca; o título da tela (para o leitor de tela) é "Resumo". */}
          <h1 className="sr-only">Resumo</h1>
          <span aria-hidden className="text-xl font-semibold">
            junto$
          </span>
          <SeletorMes mes={mes} onChange={setMes} />
        </div>
        <div className="mt-4">
          <ValorGrande rotulo={cabecalho.rotulo} valor={cabecalho.valor} sinal={cabecalho.sinal} />
        </div>
        {cabecalho.linhas.length > 0 && (
          <div className="mt-1.5 flex gap-[18px] text-[13px] text-white">
            {cabecalho.linhas.map((linha) => (
              <span key={linha}>{linha}</span>
            ))}
          </div>
        )}
      </header>
      <div className="entra mt-3.5" style={ordem(1)}>
        <SeletorSegmentado opcoes={opcoesVisao} valor={visao} onChange={setVisao} />
      </div>
      <div aria-hidden className="h-[86px]" />

      {vazia ? (
        <div className="entra" style={ordem(2)}>
          <ConviteVazio
            texto="Nada por aqui ainda."
            rotuloBotao="Lançar a primeira conta"
            onLancar={lancarPrimeiraConta}
          />
        </div>
      ) : (
        <>
          <Atencao itens={atencao} ordem={2} />
          {resumo.saldoAcumulado !== undefined && (
            <SaldoAcumulado valor={resumo.saldoAcumulado} historico={resumo.historico} ordem={3} />
          )}
          <Cartoes cartoes={cartoes} ordem={4} />
          <QuemGastou fatias={quemGastou} ordem={5} />
          <Juros mes={resumo.juros.mes} ano={resumo.juros.ano} nomeDoAno={ano} ordem={6} />
          <PorCategoria
            categorias={porCategoria}
            ordem={7}
            {...(visao === 'junto' && { titulo: 'Por categoria (competência)' })}
          />
          <Dividas dividas={dividas} ordem={8} />
        </>
      )}
      <div aria-hidden className="h-10" />
    </main>
  )
}
