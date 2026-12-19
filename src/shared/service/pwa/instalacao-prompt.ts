// Evento `beforeinstallprompt` do Chrome/Android. O navegador dispara isso
// uma única vez, bem cedo no carregamento, e se ninguém escutar (ou escutar
// tarde demais) ele se perde — por isso a captura começa fora do React, no
// `main.tsx`, antes da tela de Ajustes sequer existir.
export type EventoAntesInstalar = Event & {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export type EstadoInstalacao = {
  evento: EventoAntesInstalar | null
  appInstalado: boolean
}

let estado: EstadoInstalacao = { evento: null, appInstalado: false }
let capturaIniciada = false
const ouvintes = new Set<() => void>()

function notificar(): void {
  for (const ouvinte of ouvintes) ouvinte()
}

function aoCapturarPrompt(evento: Event): void {
  // Impede o mini-infobar automático do Chrome: a tela de Ajustes decide
  // quando (e se) oferece o botão de instalar.
  evento.preventDefault()
  estado = { evento: evento as EventoAntesInstalar, appInstalado: false }
  notificar()
}

function aoInstalar(): void {
  estado = { evento: null, appInstalado: true }
  notificar()
}

// Chamado uma vez, o quanto antes (ex.: `main.tsx`), para não perder o
// `beforeinstallprompt`. Chamadas repetidas não duplicam os listeners.
export function iniciarCapturaInstalacao(): void {
  if (capturaIniciada) return
  capturaIniciada = true

  window.addEventListener('beforeinstallprompt', aoCapturarPrompt)
  window.addEventListener('appinstalled', aoInstalar)
}

export function obterEstadoInstalacao(): EstadoInstalacao {
  return estado
}

// `beforeinstallprompt` só pode ser usado uma vez (`prompt()` vira no-op
// depois, aceito ou não): depois de chamar `prompt()`, a tela descarta o
// evento gasto para voltar a mostrar os passos manuais em vez de um botão
// que não faz mais nada.
export function consumirInstalacao(): void {
  if (!estado.evento) return
  estado = { ...estado, evento: null }
  notificar()
}

export function assinarInstalacao(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  return () => ouvintes.delete(ouvinte)
}

// Só para os testes: volta tudo ao estado inicial entre os casos, inclusive
// removendo os listeners para a próxima `iniciarCapturaInstalacao` recomeçar
// do zero.
export function resetarInstalacaoParaTeste(): void {
  window.removeEventListener('beforeinstallprompt', aoCapturarPrompt)
  window.removeEventListener('appinstalled', aoInstalar)
  estado = { evento: null, appInstalado: false }
  capturaIniciada = false
  ouvintes.clear()
}
