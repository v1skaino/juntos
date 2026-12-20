import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion'
import { cn } from '@/shared/utils/cn'
import { useAjustesPage } from './hook'

// Atraso (desde a abertura dos Ajustes) de cada bloco de conteúdo, do
// protótipo aprovado: `docs/prototipos/ajustes.html`.
const ATRASO_AVATARES = '0.45s'
const ATRASO_NOME = '0.75s'
const ATRASO_BOTOES = '0.85s'
const ATRASO_LISTA_ACESSO = '1s'
const ATRASO_LISTA_AJUSTES = '1.1s'
const ATRASO_SAIR = '1.2s'

function estiloEntrada(
  animar: boolean,
  atraso: string,
  nome: string,
  duracao = '0.45s',
): CSSProperties {
  if (!animar) return {}

  return {
    opacity: 0,
    animationName: nome,
    animationDuration: duracao,
    animationTimingFunction: 'ease',
    animationDelay: atraso,
    animationFillMode: 'both',
  }
}

export function AjustesPage() {
  const reduzirMovimento = useReducedMotion()
  const animar = !reduzirMovimento
  const {
    selfInitial,
    otherInitial,
    coupleName,
    highlightInvite,
    accessList,
    driveUrl,
    appVersion,
    installInfo,
    showInstallSteps,
    toggleInstallSteps,
    handleSignOut,
  } = useAjustesPage()

  const estiloAvatarSelf: CSSProperties = animar
    ? {
        opacity: 0,
        animationName: 'ajustes-avatar-esquerda',
        animationDuration: '0.7s',
        animationTimingFunction: 'cubic-bezier(.2,.9,.25,1.15)',
        animationDelay: ATRASO_AVATARES,
        animationFillMode: 'both',
      }
    : {}

  const estiloAvatarOther: CSSProperties = animar
    ? {
        opacity: 0,
        animationName: 'ajustes-avatar-direita',
        animationDuration: '0.7s',
        animationTimingFunction: 'cubic-bezier(.2,.9,.25,1.15)',
        animationDelay: ATRASO_AVATARES,
        animationFillMode: 'both',
      }
    : {}

  return (
    <main className="flex flex-col gap-5 px-5 pt-1 pb-10">
      <h1
        className="mt-1 text-xl font-semibold text-white"
        style={estiloEntrada(animar, '0.2s', 'ajustes-entra')}
      >
        Ajustes
      </h1>

      <div className="flex flex-col items-center gap-2">
        <div className="flex justify-center">
          <span
            style={estiloAvatarSelf}
            className="border-card bg-forte flex h-18 w-18 items-center justify-center rounded-full border-4 text-2xl font-semibold text-white"
          >
            {selfInitial}
          </span>
          {otherInitial && (
            <span
              style={estiloAvatarOther}
              className="border-card bg-onda-1 -ml-4 flex h-18 w-18 items-center justify-center rounded-full border-4 text-2xl font-semibold text-white"
            >
              {otherInitial}
            </span>
          )}
        </div>

        <div
          className="text-center"
          style={estiloEntrada(animar, ATRASO_NOME, 'ajustes-fade', '0.4s')}
        >
          <p className="text-lg font-semibold">{coupleName}</p>
          <p className="text-muted-foreground text-sm">dividindo a planilha Junto$</p>
        </div>
      </div>

      <div className="flex gap-2.5" style={estiloEntrada(animar, ATRASO_BOTOES, 'ajustes-entra')}>
        <Link
          to="/convite"
          data-highlighted={highlightInvite}
          className={cn(
            'bg-forte min-h-11 flex-1 rounded-2xl px-3 py-3 text-center text-sm font-medium text-white',
            highlightInvite && 'ring-onda-1 ring-2 ring-offset-2',
          )}
        >
          Convidar
        </Link>

        {driveUrl && (
          <a
            href={driveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-forte min-h-11 flex-1 rounded-2xl bg-white px-3 py-3 text-center text-sm font-medium"
          >
            Abrir no Drive
          </a>
        )}
      </div>

      <ul
        className="bg-card flex flex-col rounded-[20px]"
        style={estiloEntrada(animar, ATRASO_LISTA_ACESSO, 'ajustes-entra')}
      >
        {accessList.map((person, index) => (
          <li
            key={person.key}
            className={cn(
              'flex min-h-13 items-center gap-3 px-4 py-3.5',
              index > 0 && 'border-divisoria border-t',
            )}
          >
            <div className="flex-1">
              <p className="text-sm font-medium">{person.label}</p>
              <p className="text-muted-foreground text-xs">{person.email}</p>
            </div>
            {person.roleLabel && (
              <span
                className={cn(
                  'rounded-full px-2.5 py-1 text-xs font-medium',
                  person.roleLabel === 'Dono' ? 'bg-secondary text-forte' : 'bg-paga/10 text-paga',
                )}
              >
                {person.roleLabel}
              </span>
            )}
          </li>
        ))}
      </ul>

      <ul
        className="bg-card flex flex-col rounded-[20px]"
        style={estiloEntrada(animar, ATRASO_LISTA_AJUSTES, 'ajustes-entra')}
      >
        <li className="border-divisoria border-b">
          <Link
            to="/ajustes/aparencia"
            className="flex min-h-13 items-center px-4 py-3.5 text-sm font-medium"
          >
            <span className="flex-1">Aparência</span>
            <span aria-hidden="true" className="text-muted-foreground text-lg">
              ›
            </span>
          </Link>
        </li>

        <li className="border-divisoria border-b">
          <Link
            to="/ajustes/empresa"
            className="flex min-h-13 items-center px-4 py-3.5 text-sm font-medium"
          >
            <span className="flex-1">Minha empresa</span>
            <span aria-hidden="true" className="text-muted-foreground text-lg">
              ›
            </span>
          </Link>
        </li>

        <li className="border-divisoria border-b">
          <Link
            to="/ajustes/categorias"
            className="flex min-h-13 items-center px-4 py-3.5 text-sm font-medium"
          >
            <span className="flex-1">Categorias</span>
            <span aria-hidden="true" className="text-muted-foreground text-lg">
              ›
            </span>
          </Link>
        </li>

        <li className="border-divisoria border-b">
          <Link
            to="/ajustes/pessoas"
            className="flex min-h-13 items-center px-4 py-3.5 text-sm font-medium"
          >
            <span className="flex-1">Pessoas</span>
            <span aria-hidden="true" className="text-muted-foreground text-lg">
              ›
            </span>
          </Link>
        </li>

        <li className="border-divisoria border-b">
          <Link
            to="/ajustes/inicio"
            className="flex min-h-13 items-center px-4 py-3.5 text-sm font-medium"
          >
            <span className="flex-1">Início das contas</span>
            <span aria-hidden="true" className="text-muted-foreground text-lg">
              ›
            </span>
          </Link>
        </li>

        <li className="border-divisoria border-b">
          <Link
            to="/planilha"
            className="flex min-h-13 items-center px-4 py-3.5 text-sm font-medium"
          >
            <span className="flex-1">Trocar planilha</span>
            <span aria-hidden="true" className="text-muted-foreground text-lg">
              ›
            </span>
          </Link>
        </li>

        {installInfo.kind === 'steps' && (
          <li className={cn(!showInstallSteps && 'border-divisoria border-b')}>
            <button
              type="button"
              onClick={toggleInstallSteps}
              aria-expanded={showInstallSteps}
              className="flex min-h-13 w-full items-center px-4 py-3.5 text-left text-sm font-medium"
            >
              <span className="flex-1">Instalar na tela de início</span>
              <span aria-hidden="true" className="text-muted-foreground text-lg">
                ›
              </span>
            </button>

            {showInstallSteps && (
              <ol className="text-muted-foreground flex flex-col gap-1.5 px-4 pb-4 text-sm">
                {installInfo.steps.map((step, index) => (
                  <li key={step}>
                    {index + 1}. {step}
                  </li>
                ))}
              </ol>
            )}
          </li>
        )}

        {installInfo.kind === 'button' && (
          <li className="border-divisoria flex min-h-13 items-center gap-3 border-b px-4 py-3.5">
            <span className="flex-1 text-sm font-medium">Instalar na tela de início</span>
            <button
              type="button"
              onClick={() => void installInfo.install()}
              className="bg-forte min-h-11 rounded-2xl px-4 text-sm font-medium text-white"
            >
              Instalar
            </button>
          </li>
        )}

        <li className="flex min-h-13 items-center px-4 py-3.5">
          <div className="flex-1">
            <p className="text-sm font-medium">Versão {appVersion}</p>
            <p className="text-muted-foreground text-xs">Tudo atualizado</p>
          </div>
        </li>
      </ul>

      <button
        type="button"
        onClick={() => void handleSignOut()}
        style={estiloEntrada(animar, ATRASO_SAIR, 'ajustes-entra')}
        className="text-vencida min-h-11 text-center text-sm font-medium"
      >
        Sair da conta
      </button>
    </main>
  )
}
