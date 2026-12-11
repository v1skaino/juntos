// Gera os ícones do PWA a partir da fonte única da marca: `public/brand/ondas.svg`
// (só as ondas, sem letra). O SVG já é full-bleed (preenche 100% do quadrado,
// sem transparência), então o ícone normal e o maskable usam o mesmo
// recorte — sem margem de segurança, como definido no manual de marca.
import { readFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const __dirname = dirname(fileURLToPath(import.meta.url))
const publicDir = resolve(__dirname, '..', 'public')
const ondasSvgPath = resolve(publicDir, 'brand', 'ondas.svg')
const ondasSvg = readFileSync(ondasSvgPath)

async function writeIcon(path, size) {
  await sharp(ondasSvg, { density: 384 }).resize(size, size).png().toFile(path)
  console.log(`gerado: ${path}`)
}

async function main() {
  mkdirSync(resolve(publicDir, 'icons'), { recursive: true })

  await writeIcon(resolve(publicDir, 'icons', 'icon-192.png'), 192)
  await writeIcon(resolve(publicDir, 'icons', 'icon-512.png'), 512)
  await writeIcon(resolve(publicDir, 'icons', 'maskable-512.png'), 512)
  await writeIcon(resolve(publicDir, 'apple-touch-icon.png'), 180)
}

main()
