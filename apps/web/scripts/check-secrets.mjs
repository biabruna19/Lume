#!/usr/bin/env node
/**
 * Garante que o build publicado (dist/) não leva segredos: chaves de servidor do
 * Supabase (service_role), da Anthropic, da Pluggy ou qualquer JWT que não seja a
 * chave pública "anon". Roda no CI depois do build: `npm run check:secrets`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = new URL('../dist/', import.meta.url).pathname
const patterns = [
  [/service_role/, 'menção a service_role'],
  [/sk-ant-[A-Za-z0-9_-]{8,}/, 'chave da Anthropic'],
  [/ANTHROPIC_API_KEY|PLUGGY_CLIENT_SECRET|PLUGGY_CLIENT_ID|SUPABASE_SERVICE_ROLE/, 'nome de segredo do servidor'],
  [/clientSecret/, 'clientSecret da Pluggy'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'chave privada'],
]

const files = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(js|mjs|html|json|webmanifest|css|txt|map)$/.test(name)) files.push(p)
  }
}
try {
  walk(root)
} catch {
  console.error('dist/ não encontrado: rode o build antes.')
  process.exit(1)
}

const problems = []
for (const file of files) {
  const text = readFileSync(file, 'utf8')
  for (const [re, what] of patterns) if (re.test(text)) problems.push(`${relative(root, file)}: ${what}`)
  // JWTs embutidos: só a chave pública (role anon) pode ir para o navegador
  for (const [jwt] of text.matchAll(/eyJ[A-Za-z0-9_-]{8,}\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g)) {
    let role = '?'
    try {
      role = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()).role ?? '?'
    } catch {
      // não é JWT de verdade
    }
    if (role !== 'anon') problems.push(`${relative(root, file)}: JWT com role "${role}"`)
  }
}

if (problems.length) {
  console.error(`Segredos no build (${problems.length}):\n  ${problems.join('\n  ')}`)
  process.exit(1)
}
console.log(`Sem segredos no build (${files.length} arquivos verificados).`)
