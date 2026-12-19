// App instalado na tela inicial (PWA): usado tanto no login do Google
// (`google-identity.ts`, que no app instalado pula o popup e vai direto pelo
// redirecionamento) quanto nos Ajustes (que esconde o convite para instalar
// quando já está instalado).
export function isStandaloneDisplay(): boolean {
  const navigatorStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone
  if (navigatorStandalone === true) {
    return true
  }

  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(display-mode: standalone)').matches
    : false
}
