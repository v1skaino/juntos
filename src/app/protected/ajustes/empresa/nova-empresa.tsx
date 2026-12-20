import { useEffect, useState, type CSSProperties } from 'react'
import { CampoValor } from '@/shared/components/contas/campo-valor'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { Pilulas } from '@/shared/components/contas/pilulas'
import type { Centavos, Empresa } from '@/shared/domain/contas/types'
import { mesDe } from '@/shared/domain/contas/datas'
import { useAcao } from '@/shared/hooks/use-acao'
import { useContas } from '@/shared/hooks/use-contas'
import { useSession } from '@/shared/hooks/use-session'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'
import { driveService } from '@/shared/service/drive/service'
import { hojeLocal } from '@/shared/utils/hoje-local'

export type NovaEmpresaProps = {
  /** Presente = editando; ausente = cadastrando a primeira empresa. */
  empresaExistente?: Empresa
  onSalvar(): void
  onVoltar(): void
}

function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? ''
}

type Dono = { email: string; nome: string }

// Dono/dona da empresa: só pode ser uma das pessoas do casal (as mesmas que
// têm acesso à planilha). Antes do convite aceito, só "você" mesmo.
function usePessoasDoCasal(): Dono[] {
  const { user } = useSession()
  const { active } = useSpreadsheet()
  const [pessoas, setPessoas] = useState<Dono[]>(
    user ? [{ email: user.email, nome: primeiroNome(user.name) }] : [],
  )

  useEffect(() => {
    if (!active) return
    let cancelado = false

    driveService
      .listPeople(active.id)
      .then((encontradas) => {
        if (cancelado) return
        setPessoas(encontradas.map((p) => ({ email: p.email, nome: primeiroNome(p.name) })))
      })
      .catch(() => {
        // Sem acesso à lista (ex.: 403): segue só com quem já estava em
        // `pessoas` (o próprio usuário), sem quebrar o formulário.
      })

    return () => {
      cancelado = true
    }
  }, [active])

  return pessoas
}

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

// Cadastro/edição da empresa própria (MEI): nome, dono, CNPJ opcional, DAS
// (valor e dia) e limite anual opcional — ver "Nova empresa" em
// `docs/prototipos/empresa.html`.
export function NovaEmpresa({ empresaExistente, onSalvar, onVoltar }: NovaEmpresaProps) {
  const { acoes } = useContas()
  const pessoas = usePessoasDoCasal()

  const [nome, setNome] = useState(empresaExistente?.nome ?? '')
  const [dono, setDono] = useState(empresaExistente?.dono ?? pessoas[0]?.email ?? '')
  const [cnpj, setCnpj] = useState(empresaExistente?.cnpj ?? '')
  const [dasValor, setDasValor] = useState<Centavos | null>(empresaExistente?.dasValor ?? null)
  const [dasDia, setDasDia] = useState(empresaExistente?.dasDia?.toString() ?? '')
  const [limiteAnual, setLimiteAnual] = useState<Centavos | null>(
    empresaExistente?.limiteAnual ?? null,
  )

  const salvar = useAcao(() => {
    const dia = Number(dasDia)
    return acoes.salvarEmpresa({
      ...(empresaExistente ? { id: empresaExistente.id } : {}),
      nome: nome.trim(),
      dono,
      ...(cnpj.trim() && { cnpj: cnpj.trim() }),
      dasValor: dasValor ?? 0,
      dasDia: dia,
      dasDesde: empresaExistente?.dasDesde ?? mesDe(hojeLocal()),
      ...(empresaExistente?.historicoDas && { historicoDas: empresaExistente.historicoDas }),
      ...(limiteAnual !== null && { limiteAnual }),
    })
  })

  const diaValido = Number.isInteger(Number(dasDia)) && Number(dasDia) >= 1 && Number(dasDia) <= 31
  const podeSalvar = nome.trim() !== '' && dono !== '' && dasValor !== null && diaValido

  async function handleSalvar() {
    if (!podeSalvar) return
    const ok = await salvar.executar()
    if (ok) onSalvar()
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 pt-1 pb-10">
      <header className="entra flex min-h-11 items-center text-white" style={ordem(0)}>
        <button
          type="button"
          aria-label="Voltar"
          onClick={onVoltar}
          className="-ml-3 flex size-11 items-center justify-center text-[22px]"
        >
          ‹
        </button>
        <h1 className="flex-1 text-center font-medium">
          {empresaExistente ? 'Editar empresa' : 'Nova empresa'}
        </h1>
        <span aria-hidden="true" className="size-11" />
      </header>

      <div className="entra mt-[176px] flex flex-col gap-4" style={ordem(1)}>
        <label className="flex flex-col gap-1">
          <span className="text-texto-secundario text-sm">Nome</span>
          <input
            value={nome}
            onChange={(evento) => setNome(evento.target.value)}
            className="ring-divisoria rounded-2xl bg-white px-4 py-3 text-base ring-1 ring-inset"
          />
        </label>

        <div>
          <p className="text-texto-secundario mb-2 text-sm">Dona/dono</p>
          <Pilulas
            opcoes={pessoas.map((p) => ({ valor: p.email, rotulo: p.nome }))}
            valor={dono || null}
            onChange={setDono}
          />
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-texto-secundario text-sm">CNPJ (opcional)</span>
          <input
            value={cnpj}
            onChange={(evento) => setCnpj(evento.target.value)}
            className="ring-divisoria rounded-2xl bg-white px-4 py-3 text-base ring-1 ring-inset"
          />
        </label>

        <div>
          <p className="text-texto-secundario mb-2 text-sm">Imposto mensal (DAS)</p>
          <div className="flex gap-2.5">
            <div className="flex-1">
              <CampoValor valor={dasValor} onChange={setDasValor} rotulo="Valor" />
            </div>
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-texto-secundario text-sm">Vence dia</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                value={dasDia}
                onChange={(evento) => setDasDia(evento.target.value)}
                className="ring-divisoria rounded-2xl bg-white px-4 py-3 text-base ring-1 ring-inset"
              />
            </label>
          </div>
        </div>

        <div>
          <CampoValor
            valor={limiteAnual}
            onChange={setLimiteAnual}
            rotulo="Limite anual (opcional)"
          />
          <p className="text-texto-secundario mt-1 text-xs">
            Você digita o teto que vale para você. O app só acompanha.
          </p>
        </div>

        <button
          type="button"
          disabled={!podeSalvar || salvar.ocupado}
          onClick={() => void handleSalvar()}
          className="bg-forte min-h-11 rounded-2xl font-medium text-white disabled:opacity-60"
        >
          {salvar.ocupado ? 'Salvando…' : 'Salvar empresa'}
        </button>
        <ErroDaAcao erro={salvar.erro} />
      </div>
    </main>
  )
}
