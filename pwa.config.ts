import type { VitePWAOptions } from 'vite-plugin-pwa'
import { BRAND_COLORS } from './src/shared/config/brand/colors.ts'

/**
 * Domínios do Google que o service worker nunca deve interceptar ou colocar
 * em cache: chamadas de API (googleapis.com, apis.google.com) e de
 * autenticação (accounts.google.com) precisam sempre ir direto para a rede.
 */
export const googleDomainsDenylist = [
  /^https:\/\/www\.googleapis\.com\//,
  /^https:\/\/apis\.google\.com\//,
  /^https:\/\/accounts\.google\.com\//,
]

/**
 * A página de teste de viabilidade em `public/spike/` tem seu próprio
 * `index.html` e precisa ser servida direto do servidor — sem o service
 * worker interceptar a navegação e devolver o shell do app React no lugar.
 */
export const spikePageDenylist = [/^\/juntos\/spike\//]

export const pwaOptions: Partial<VitePWAOptions> = {
  registerType: 'prompt',
  injectRegister: false,
  includeAssets: ['apple-touch-icon.png'],
  manifest: {
    name: 'Junto$',
    short_name: 'Junto$',
    description: 'Junto$: contas compartilhadas, simples de organizar.',
    lang: 'pt-BR',
    start_url: '/juntos/',
    scope: '/juntos/',
    display: 'standalone',
    background_color: BRAND_COLORS.fundo,
    theme_color: BRAND_COLORS.coral1,
    icons: [
      {
        src: 'icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: 'icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: 'icons/maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  },
  workbox: {
    navigateFallback: 'index.html',
    navigateFallbackDenylist: [...googleDomainsDenylist, ...spikePageDenylist],
  },
}
