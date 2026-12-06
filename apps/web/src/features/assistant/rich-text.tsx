import type { ReactNode } from 'react'

/** **negrito** → <strong> (só isso: o texto nunca vira HTML). */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong> : part))
}

/** Respostas do assistente: parágrafos e listas simples ("- " e "1. "). */
export function RichText({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let items: string[] = []
  const flush = () => {
    if (!items.length) return
    blocks.push(
      <ul key={`l${blocks.length}`} className="space-y-1">
        {items.map((it, i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-[0.55em] size-1.5 shrink-0 rounded-full bg-accent-2" aria-hidden />
            <span className="min-w-0">{inline(it)}</span>
          </li>
        ))}
      </ul>,
    )
    items = []
  }
  for (const line of text.split('\n')) {
    const item = /^\s*(?:[-*•]\s+)(.*)$/.exec(line)
    if (item) {
      items.push(item[1])
      continue
    }
    flush()
    if (line.trim()) blocks.push(<p key={`p${blocks.length}`}>{inline(line.replace(/^#+\s*/, ''))}</p>)
  }
  flush()
  return <div className="space-y-2">{blocks}</div>
}
