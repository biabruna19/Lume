import { Bell, CalendarDays, ChevronLeft, NotebookPen, PiggyBank, Sparkles, Wallet, type LucideIcon } from 'lucide-react'
import { useState } from 'react'

import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'

import { tourStore } from './tour-store'

type Step = { icon: LucideIcon; title: string; text: string; examples?: string[]; where?: string }

/** Só o que existe e funciona hoje no app. */
const STEPS: Step[] = [
  {
    icon: Sparkles,
    title: 'Boas-vindas ao LUME',
    text: 'Seu dinheiro, tarefas e agenda em um só app. Veja o essencial em 1 minuto.',
  },
  {
    icon: Wallet,
    title: 'Lançar um gasto em segundos',
    text: 'Escreva como fala. O LUME entende valor, data e parcelas.',
    examples: ['Mercado 85', 'Uber 23 ontem', 'TV 1200 em 3x', 'Salário 4500'],
    where: 'No botão + ou em Finanças.',
  },
  {
    icon: PiggyBank,
    title: 'Seu dinheiro organizado',
    text: 'Contas, cartões e limite por categoria. Gastos fixos entram sozinhos todo mês.',
    where: 'Em Finanças.',
  },
  {
    icon: NotebookPen,
    title: 'Planner do dia a dia',
    text: 'Tarefas, hábitos, rotinas e notas. O que se repete na Agenda entra sozinho na rotina.',
    where: 'Em Planner.',
  },
  {
    icon: CalendarDays,
    title: 'Agenda e metas',
    text: 'Compromissos e contas no calendário. Nas metas, veja quanto falta.',
    where: 'Em Agenda e em Metas.',
  },
  {
    icon: Bell,
    title: 'Avisos no celular',
    text: 'O sino lembra contas, tarefas e compromissos. O assistente com IA chega na próxima versão.',
    where: 'Temas e ajustes ficam no Perfil.',
  },
]

/** Guia de primeiros passos, em etapas, com "Pular" sempre à mão. */
export function FirstStepsTour({ onFirstEntry }: { onFirstEntry: () => void }) {
  const [i, setI] = useState(0)
  const step = STEPS[i]
  const last = i === STEPS.length - 1
  const Icon = step.icon
  const close = () => tourStore.finish()

  return (
    <Sheet
      open
      onClose={close}
      title={step.title}
      leading={
        i > 0 ? (
          <button type="button" onClick={() => setI(i - 1)} aria-label="Voltar" className="-ml-2 grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2">
            <ChevronLeft className="size-5" aria-hidden />
          </button>
        ) : undefined
      }>
      <div className="space-y-5 pb-1">
        <div className="flex items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-[1.1rem] bg-accent-soft text-accent-2">
            <Icon className="size-7" aria-hidden />
          </span>
          <p className="text-lume-body text-fg-2">{step.text}</p>
        </div>
        {step.examples ? (
          <ul className="flex flex-wrap gap-2" aria-label="Exemplos">
            {step.examples.map((e) => (
              <li key={e} className="rounded-full border border-line bg-surface-2 px-3 py-1.5 text-lume-body text-fg">“{e}”</li>
            ))}
          </ul>
        ) : null}
        {step.where ? <p className="text-lume-aux text-fg-3">{step.where}</p> : null}

        <div className="flex items-center justify-center gap-1.5" aria-label={`Passo ${i + 1} de ${STEPS.length}`} role="img">
          {STEPS.map((s, k) => (
            <span key={s.title} className={`h-1.5 rounded-full transition-all ${k === i ? 'w-5 bg-accent' : 'w-1.5 bg-line-strong'}`} />
          ))}
        </div>

        {last ? (
          <div className="space-y-2">
            <LumeButton className="w-full" onClick={() => { close(); onFirstEntry() }}>Fazer meu primeiro lançamento</LumeButton>
            <LumeButton variant="link" className="w-full" onClick={close}>Explorar por conta própria</LumeButton>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <LumeButton variant="link" className="-ml-4" onClick={close}>Pular</LumeButton>
            <LumeButton onClick={() => setI(i + 1)}>{i === 0 ? 'Vamos lá' : 'Próximo'}</LumeButton>
          </div>
        )}
      </div>
    </Sheet>
  )
}
