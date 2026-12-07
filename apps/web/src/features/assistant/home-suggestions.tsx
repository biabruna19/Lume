import type { CSSProperties, ReactNode } from 'react'
import { Lightbulb } from 'lucide-react'

import { LumeSurface } from '@/components/visual/LumeSurface'
import { useTransactions } from '@/features/finance/transactions-store'
import { useNotificationSettings } from '@/features/notifications/settings'

import { buildInsights } from './insights'

/** Dicas de economia calculadas dos seus lançamentos (sem IA). Só aparece quando há dica. */
export function Suggestions({ today, title, style }: { today: Date; title: ReactNode; style?: CSSProperties }) {
  const txs = useTransactions()
  const limit = useNotificationSettings().spending.monthlyLimitCents
  const tips = buildInsights(txs, today, limit).slice(0, 3)
  if (!tips.length) return null
  return (
    <section className="animate-rise space-y-3" style={style}>
      {title}
    <div className="space-y-2">
      {tips.map((t) => (
          <LumeSurface key={t.key} radius="md" className="flex items-start gap-3 border-[color-mix(in_oklab,var(--accent-3)_22%,transparent)] bg-[color-mix(in_oklab,var(--accent)_8%,var(--surface))] px-4 py-3">
            <Lightbulb className="mt-0.5 size-5 shrink-0 text-accent-4" strokeWidth={1.7} aria-hidden />
            <p className="text-lume-body">{t.text}</p>
          </LumeSurface>
        ))}
    </div>
    </section>
  )
}
