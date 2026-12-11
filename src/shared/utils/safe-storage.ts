// `localStorage` pode lançar em modo privado, com a cota excedida ou quando o
// navegador bloqueia o acesso. `safeStorage` nunca lança: falha silenciosa e
// devolve `null` na leitura.
export const safeStorage = {
  get(key: string): string | null {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key: string, value: string): void {
    try {
      window.localStorage.setItem(key, value)
    } catch {
      // Armazenamento indisponível: ignora silenciosamente.
    }
  },
  remove(key: string): void {
    try {
      window.localStorage.removeItem(key)
    } catch {
      // Armazenamento indisponível: ignora silenciosamente.
    }
  },
}
