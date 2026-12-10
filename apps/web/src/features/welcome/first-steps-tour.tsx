import { Sparkles } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { LumeButton } from '@/components/visual/LumeButton'

import { tourStore } from './tour-store'

/**
 * Guia de primeiros passos com destaque na própria função: a tela escurece, a
 * função fica acesa e uma caixa de texto aparece ao lado dela. `targets`: os
 * elementos [data-tour] possíveis (vale o primeiro visível — celular ou computador).
 * Só o que existe e funciona hoje no app.
 */
type Step = { targets: string[]; title: string; text: string; examples?: string[] }

const STEPS: Step[] = [
  { targets: [], title: 'Boas-vindas ao LUME', text: 'Seu dinheiro, tarefas e agenda em um só app. Veja o essencial em 1 minuto.' },
  { targets: ['quick-entry'], title: 'Lance em segundos', text: 'Escreva como fala. O LUME entende valor, data e parcelas.', examples: ['Mercado 85', 'Uber 23 ontem', 'TV 1200 em 3x'] },
  { targets: ['nav-/financas', 'balance'], title: 'Seu dinheiro', text: 'Saldo, contas, cartões, contas fixas, dívidas e limite por categoria ficam em Finanças.' },
  { targets: ['add'], title: 'Botão +', text: 'Gasto, tarefa ou compromisso: tudo começa aqui.' },
  { targets: ['nav-/agenda'], title: 'Agenda', text: 'Compromissos e contas a pagar no calendário.' },
  { targets: ['nav-/planner'], title: 'Organizar', text: 'Tarefas, hábitos, rotinas e notas. O que se repete entra sozinho na rotina.' },
  { targets: ['bell'], title: 'Avisos', text: 'O sino lembra contas, tarefas e compromissos. Também dá para receber no celular.' },
  { targets: ['nav-/perfil'], title: 'Perfil', text: 'Foto, temas, bloqueio com PIN ou Face ID e compartilhados com outra pessoa.' },
]

const PAD = 6
const visible = (el: Element) => {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}
function findTarget(targets: string[]): HTMLElement | null {
  for (const t of targets) {
    const el = [...document.querySelectorAll<HTMLElement>(`[data-tour="${t}"]`)].find(visible)
    if (el) return el
  }
  return null
}

type Box = { top: number; left: number; width: number; height: number }

export function FirstStepsTour({ onFirstEntry }: { onFirstEntry: () => void }) {
  const [i, setI] = useState(0)
  const [box, setBox] = useState<Box | null>(null)
  const [tipH, setTipH] = useState(0)
  const tipRef = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const step = STEPS[i]
  const last = i === STEPS.length - 1
  const close = useCallback(() => tourStore.finish(), [])

  // o guia acontece no Início
  useEffect(() => {
    if (pathname !== '/') navigate('/', { replace: true })
  }, [pathname, navigate])

  const measure = useCallback(() => {
    const el = findTarget(step.targets)
    if (!el) return setBox(null)
    const r = el.getBoundingClientRect()
    setBox({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 })
  }, [step])

  useLayoutEffect(() => {
    const el = findTarget(step.targets)
    // elementos fixos (barra de baixo) não precisam rolar
    if (el && getComputedStyle(el.closest('nav, aside') ?? el).position !== 'fixed') el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior })
    const raf = requestAnimationFrame(measure)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    const id = setInterval(measure, 400) // a tela ainda pode estar animando
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
      clearInterval(id)
      cancelAnimationFrame(raf)
    }
  }, [step, measure])

  useLayoutEffect(() => {
    if (tipRef.current) setTipH(tipRef.current.offsetHeight)
  }, [i, box])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  // caixa abaixo da função se couber; senão, acima. Sem alvo: no centro.
  const vw = typeof window !== 'undefined' ? window.innerWidth : 400
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const tipW = Math.min(340, vw - 24)
  let tipStyle: React.CSSProperties = { width: tipW, left: (vw - tipW) / 2, top: Math.max(12, (vh - tipH) / 2) }
  let arrow: { left: number; up: boolean } | null = null
  if (box) {
    const left = Math.min(Math.max(12, box.left + box.width / 2 - tipW / 2), vw - tipW - 12)
    const below = box.top + box.height + 14 + tipH <= vh - 8
    const top = below ? box.top + box.height + 14 : Math.max(12, box.top - 14 - tipH)
    tipStyle = { width: tipW, left, top }
    arrow = { left: Math.min(Math.max(16, box.left + box.width / 2 - left), tipW - 16), up: below }
  }

  return (
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text">
      {/* fundo escuro com um "buraco" sobre a função */}
      {box ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-[1rem] ring-2 ring-[var(--accent-mid)] transition-all duration-300 ease-out"
          style={{ top: box.top, left: box.left, width: box.width, height: box.height, boxShadow: '0 0 0 9999px rgba(5,4,10,0.72)' }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[rgba(5,4,10,0.72)]" />
      )}
      {/* clique fora não faz nada (evita fechar sem querer); a função fica visível mas não clicável */}
      <div className="absolute inset-0" />

      <div ref={tipRef} className="absolute rounded-[var(--lume-radius-lg)] border border-line bg-[var(--lume-surface-raised)] p-4 shadow-[0_18px_50px_rgba(0,0,0,0.45)] transition-[top,left] duration-300 ease-out" style={tipStyle}>
        {arrow ? (
          <span
            aria-hidden
            className={`absolute size-3 rotate-45 border-line bg-[var(--lume-surface-raised)] ${arrow.up ? '-top-1.5 border-l border-t' : '-bottom-1.5 border-b border-r'}`}
            style={{ left: arrow.left - 6 }}
          />
        ) : null}
        <div className="flex items-start gap-3">
          {i === 0 ? (
            <span className="grid size-10 shrink-0 place-items-center rounded-[0.8rem] bg-accent-soft text-accent-2"><Sparkles className="size-5" aria-hidden /></span>
          ) : null}
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[0.7rem] font-medium uppercase tracking-[0.08em] text-fg-3">{i + 1} de {STEPS.length}</p>
            <h2 id="tour-title" className="text-lume-card font-semibold">{step.title}</h2>
            <p id="tour-text" className="text-lume-body text-fg-2">{step.text}</p>
          </div>
        </div>
        {step.examples ? (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Exemplos">
            {step.examples.map((e) => (
              <li key={e} className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-lume-aux text-fg">“{e}”</li>
            ))}
          </ul>
        ) : null}

        {last ? (
          <div className="mt-4 space-y-1">
            <LumeButton className="w-full" onClick={() => { close(); onFirstEntry() }}>Fazer meu primeiro lançamento</LumeButton>
            <LumeButton variant="link" className="w-full" onClick={close}>Explorar por conta própria</LumeButton>
          </div>
        ) : (
          <div className="mt-4 flex items-center justify-between gap-2">
            <LumeButton variant="link" className="-ml-4" onClick={close}>Pular</LumeButton>
            <div className="flex items-center gap-1">
              {i > 0 ? <LumeButton variant="link" onClick={() => setI(i - 1)}>Voltar</LumeButton> : null}
              <LumeButton className="!min-h-10 !px-5" onClick={() => setI(i + 1)}>{i === 0 ? 'Vamos lá' : 'Próximo'}</LumeButton>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
