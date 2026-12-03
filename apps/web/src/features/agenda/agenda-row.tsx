import { Check } from 'lucide-react'

import { LumeSurface } from '@/components/visual/LumeSurface'

/** Compromisso do dia (prancha): marca, horário e título. */
export function AgendaRow({ time, title }: { time: string; title: string }) {
  return (
    <LumeSurface radius="md" className="flex items-center gap-3.5 px-4 py-3">
      <span className="grid size-[1.375rem] shrink-0 place-items-center rounded-full border-[1.5px] border-accent-2/80">
        <Check className="size-3 text-accent-2" strokeWidth={3} aria-hidden />
      </span>
      <span className="w-12 text-lume-body tabular-nums text-fg-2">{time}</span>
      <span className="text-lume-card font-medium">{title}</span>
    </LumeSurface>
  )
}
