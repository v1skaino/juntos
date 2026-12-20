import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { configDefaults, defineConfig } from 'vitest/config'
import { pwaOptions } from './pwa.config.ts'

const packageJson = JSON.parse(
  readFileSync(fileURLToPath(new URL('./package.json', import.meta.url)), 'utf-8'),
) as { version: string }

// https://vite.dev/config/
export default defineConfig({
  base: '/juntos/',
  plugins: [react(), tailwindcss(), VitePWA(pwaOptions)],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // Versão do app (mostrada em Ajustes) embutida no build: no deploy vem da
  // tag da release (`APP_VERSION=v1.2.0` → `1.2.0`, ver ci.yml); fora dele, do
  // `package.json`. `environment.ts` é o único lugar que lê essa constante.
  define: {
    __APP_VERSION__: JSON.stringify(
      (process.env.APP_VERSION || packageJson.version).replace(/^v/, ''),
    ),
  },
  build: {
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    globals: false,
    // Cópias do repositório de outras sessões (`.claude/worktrees/`) ficam
    // fora: senão o `vitest` da raiz roda os testes delas também.
    exclude: [...configDefaults.exclude, '.claude/**', '.superpowers/**'],
    // Telas com transição e formulários grandes passam de 5 s quando a
    // máquina está carregada (várias suítes ao mesmo tempo).
    testTimeout: 15000,
  },
})
