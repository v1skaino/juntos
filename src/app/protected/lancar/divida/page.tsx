import type { CSSProperties } from 'react'
import { BOTAO_PRINCIPAL, CAMPO, Cabecalho } from '@/app/protected/dividas/pecas'
import { CampoValor } from '@/shared/components/contas/campo-valor'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { Pilulas } from '@/shared/components/contas/pilulas'
import { SeletorSegmentado } from '@/shared/components/contas/seletor-segmentado'
import { dividirEmParcelas, formatarReais } from '@/shared/domain/contas/dinheiro'
import type { Centavos, Data } from '@/shared/domain/contas/types'
import { diaMes } from '../../contas/textos'
import { useNovaDivida, type Sentido, type Vencimento } from './hook'

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

const SENTIDOS: { valor: Sentido; rotulo: string }[] = [
  { valor: 'devemos', rotulo: 'Vocês devem' },
  { valor: 'devem', rotulo: 'Devem pra vocês' },
]

const VENCIMENTOS: { valor: Vencimento; rotulo: string }[] = [
  { valor: 'sem-data', rotulo: 'Sem data' },
  { valor: 'parcelada', rotulo: 'Parcelada' },
]

// "3x de R$ 166,66 (1ª de R$ 166,68) a partir de 10/01": como o valor se
// divide, pelo domínio (`dividirEmParcelas`).
function explicarParcelas(valor: Centavos | null, parcelas: string, primeiro: Data | ''): string {
  const n = Number(parcelas)
  if (valor === null || !Number.isInteger(n) || n < 1) return ''
  const valores = dividirEmParcelas(valor, n)
  const resto = valores[valores.length - 1]
  const texto =
    valores[0] === resto
      ? `${n}x de ${formatarReais(resto)}`
      : `${n}x de ${formatarReais(resto)} (1ª de ${formatarReais(valores[0])})`
  return primeiro ? `${texto} a partir de ${diaMes(primeiro)}` : texto
}

function Rotulo({ children }: { children: string }) {
  return <p className="text-texto-secundario mx-0.5 mt-4 mb-1.5 text-[13px]">{children}</p>
}

export function NovaDividaPage() {
  const { form, mudar, pessoas, casal, jaExiste, criarPessoa, salvar } = useNovaDivida()
  const devemos = form.sentido === 'devemos'
  const explicacao =
    form.vencimento === 'parcelada'
      ? explicarParcelas(form.valor, form.parcelas, form.primeiroVencimento)
      : ''

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-[22px] pt-[18px] pb-10">
      <Cabecalho titulo="Nova dívida" voltarPara="/contas?aba=dividas" />

      <div className="entra mt-[18px]" style={ordem(1)}>
        <CampoValor valor={form.valor} onChange={(v) => mudar('valor', v)} rotulo="Valor" grande />
      </div>

      <div className="entra mt-[60px] flex flex-col" style={ordem(2)}>
        <SeletorSegmentado
          opcoes={SENTIDOS}
          valor={form.sentido}
          onChange={(s) => mudar('sentido', s)}
        />

        <Rotulo>Com quem</Rotulo>
        <Pilulas
          opcoes={pessoas.map((p) => ({ valor: p.id, rotulo: p.nome }))}
          valor={form.pessoaId}
          onChange={(id) => mudar('pessoaId', id)}
          novo={{ rotulo: '+ Nova pessoa', onCriar: (nome) => void criarPessoa.executar(nome) }}
        />
        <ErroDaAcao erro={criarPessoa.erro} />
        {jaExiste && (
          <p className="text-texto-secundario mx-0.5 mt-1.5 text-xs">
            Você já tem uma dívida com {jaExiste}. O valor soma a ela.
          </p>
        )}

        <label className="mt-2.5 flex flex-col gap-1">
          <span className="text-texto-secundario text-sm">Para quê</span>
          <input
            type="text"
            value={form.descricao}
            onChange={(e) => mudar('descricao', e.target.value)}
            className={CAMPO}
          />
        </label>

        {casal.length > 1 && (
          <>
            <Rotulo>{devemos ? 'Quem pegou emprestado' : 'Quem emprestou'}</Rotulo>
            <Pilulas
              opcoes={casal.map((p) => ({ valor: p.email, rotulo: p.nome }))}
              valor={form.credor}
              onChange={(email) => mudar('credor', email)}
            />
          </>
        )}

        <label className="mt-2.5 flex flex-col gap-1">
          <span className="text-texto-secundario text-sm">Data</span>
          <input
            type="date"
            value={form.data}
            onChange={(e) => mudar('data', e.target.value)}
            className={CAMPO}
          />
        </label>

        <Rotulo>Vencimento</Rotulo>
        <SeletorSegmentado
          opcoes={VENCIMENTOS}
          valor={form.vencimento}
          onChange={(v) => mudar('vencimento', v)}
        />
        {form.vencimento === 'sem-data' ? (
          <p className="text-texto-secundario mx-0.5 mt-1.5 text-xs">
            Sem data de vencimento: vai abatendo quando puder e nunca fica atrasada.
          </p>
        ) : (
          <>
            <div className="mt-2.5 flex gap-2.5">
              <label className="flex flex-1 flex-col gap-1">
                <span className="text-texto-secundario text-sm">Parcelas</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.parcelas}
                  onChange={(e) => mudar('parcelas', e.target.value)}
                  className={CAMPO}
                />
              </label>
              <label className="flex flex-1 flex-col gap-1">
                <span className="text-texto-secundario text-sm">1º vencimento</span>
                <input
                  type="date"
                  value={form.primeiroVencimento}
                  onChange={(e) => mudar('primeiroVencimento', e.target.value)}
                  className={CAMPO}
                />
              </label>
            </div>
            {explicacao && (
              <p className="text-texto-secundario mx-0.5 mt-1.5 text-xs">{explicacao}</p>
            )}
          </>
        )}

        <button
          type="button"
          disabled={salvar.ocupado || form.valor === null}
          onClick={() => void salvar.executar()}
          className={`${BOTAO_PRINCIPAL} mt-[18px]`}
        >
          Salvar dívida
        </button>
        <ErroDaAcao erro={salvar.erro} />
      </div>
    </main>
  )
}
