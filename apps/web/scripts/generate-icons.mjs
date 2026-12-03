/**
 * Gera os ícones PNG do PWA a partir de public/favicon.svg.
 * Uso: node scripts/generate-icons.mjs   (requer Playwright + Chromium disponíveis)
 * Os PNGs gerados são versionados; só rode de novo se o símbolo mudar.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const pub = fileURLToPath(new URL('../public/', import.meta.url))
const svg = readFileSync(pub + 'favicon.svg', 'utf8')
const BG = '#09090D'

// [arquivo, tamanho, fração do ícone ocupada pelo símbolo]
const targets = [
  ['pwa-192.png', 192, 0.66],
  ['pwa-512.png', 512, 0.66],
  ['pwa-maskable-512.png', 512, 0.5], // zona segura do maskable: 80% central
  ["apple-touch-icon.png", 180, 0.64],
]

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })
for (const [file, size, ratio] of targets) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<html><body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;
    background:radial-gradient(circle at 50% 40%, #2e1650 0%, ${BG} 72%)">
    <div style="width:${size * ratio}px;height:${size * ratio}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body></html>`)
  await page.screenshot({ path: pub + file, omitBackground: false })
  console.log('ok', file)
}
await browser.close()
