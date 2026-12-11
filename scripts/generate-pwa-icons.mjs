// Gera os ícones provisórios do PWA: "J$" em fundo neutro.
// Visual provisório — a identidade visual real entra em etapa futura.
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const __dirname = dirname(fileURLToPath(import.meta.url))
const publicDir = resolve(__dirname, '..', 'public')

const BACKGROUND = '#111827'
const FOREGROUND = '#ffffff'

function svgIcon(size, { safeZone = false } = {}) {
  const fontSize = safeZone ? size * 0.3 : size * 0.4
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${size}" height="${size}" fill="${BACKGROUND}" />
      <text
        x="50%"
        y="50%"
        dominant-baseline="central"
        text-anchor="middle"
        font-family="Arial, Helvetica, sans-serif"
        font-size="${fontSize}"
        font-weight="700"
        fill="${FOREGROUND}"
      >J$</text>
    </svg>
  `
}

async function writeIcon(path, size, options) {
  await sharp(Buffer.from(svgIcon(size, options)))
    .png()
    .toFile(path)
  console.log(`gerado: ${path}`)
}

async function main() {
  mkdirSync(resolve(publicDir, 'icons'), { recursive: true })

  await writeIcon(resolve(publicDir, 'icons', 'icon-192.png'), 192)
  await writeIcon(resolve(publicDir, 'icons', 'icon-512.png'), 512)
  await writeIcon(resolve(publicDir, 'icons', 'maskable-512.png'), 512, { safeZone: true })
  await writeIcon(resolve(publicDir, 'apple-touch-icon.png'), 180)
}

main()
