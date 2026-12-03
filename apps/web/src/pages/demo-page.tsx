import { Bell, Heart, Lightbulb } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'

import { SectionTitle as SectionHeading, SeeAll } from '@/components/ui/page-header'
import { LumeBackground } from '@/components/visual/LumeBackground'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { AgendaRow } from '@/features/agenda/agenda-row'
import { EventCard } from '@/features/agenda/event-card'
import { MonthCalendar } from '@/features/agenda/month-calendar'
import { BalanceCard } from '@/features/finance/balance-card'
import { PeriodTabs } from '@/features/finance/period-tabs'
import type { PeriodName } from '@/features/finance/periods'
import { QuickEntry } from '@/features/finance/quick-entry'
import { SpendingDonut } from '@/features/finance/spending-donut'
import { TransactionRow } from '@/features/finance/transaction-row'
import { Shortcuts } from '@/features/home/shortcuts'
import { TaskRow } from '@/features/planner/task-row'
import { usePreferences } from '@/features/preferences/use-preferences'
import { WelcomeHero } from '@/features/welcome/welcome-hero'
import { formatDayLabel, startOfDay } from '@/lib/dates'

const demoTasks = [
  { title: 'Estudar para a prova', meta: 'Hoje • 09:00' },
  { title: 'Pagar conta de luz', meta: 'Hoje • 18:00' },
  { title: 'Treino na academia', meta: 'Hoje • 20:00' },
]

/**
 * Tela de demonstração da nova identidade (para aprovação antes de levar ao app).
 * Fundo, ondas SVG, logo e os componentes principais, em celular, tablet e computador.
 * Os valores são ilustrativos e a rota só existe em desenvolvimento/prévia.
 */
export function DemoPage() {
  const navigate = useNavigate()
  const { preferences } = usePreferences()
  const name = preferences.displayName.split(' ')[0] || 'Beatriz'
  const [period, setPeriod] = useState<PeriodName>('Mensal')
  const [today] = useState(() => startOfDay(new Date()))
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [selected, setSelected] = useState(today)
  const [done, setDone] = useState<boolean[]>([false, false, true])
  const [hidden, setHidden] = useState(false)
  const entryRef = useRef<HTMLInputElement>(null)
  const focusEntry = () => {
    entryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    entryRef.current?.focus({ preventScroll: true })
  }

  return (
    <div className="min-h-dvh bg-[var(--lume-black)] font-sans text-fg antialiased">
      {/* ——— 1. Abertura: a mesma da tela real do app ——— */}
      <WelcomeHero onStart={() => navigate('/')} />

      {/* ——— 2. Componentes principais ——— */}
      <section className="relative isolate overflow-hidden" aria-label="Componentes">
        <LumeBackground variant="ambient" />
        <div className="relative z-10 mx-auto max-w-[1240px] px-5 pb-28 pt-12 md:px-8 lg:pt-20">
          <header className="mb-8 flex flex-wrap items-end justify-between gap-3 md:mb-12">
            <div>
              <p className="text-lume-aux font-medium uppercase tracking-[0.14em] text-[var(--lume-violet-light)]">Prévia da identidade</p>
              <h2 className="mt-1 text-lume-title font-semibold">Componentes principais</h2>
            </div>
            <p className="rounded-full border border-[var(--lume-border-strong)] px-3 py-1 text-lume-aux text-[var(--lume-text-2)]">Valores de exemplo · nada é salvo</p>
          </header>

          <div className="grid gap-x-8 gap-y-14 md:grid-cols-2 xl:grid-cols-3">
            {/* Início */}
            <Column label="Início">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="flex items-center gap-1.5 text-lume-title font-semibold">
                    Olá, {name}! <Heart className="size-5 -rotate-12 fill-[var(--lume-purple)] text-[var(--lume-purple)]" aria-hidden />
                  </h3>
                  <p className="mt-0.5 text-lume-body text-[var(--lume-text-2)]">Que tal organizar seu dia?</p>
                </div>
                <span className="grid size-10 place-items-center rounded-full text-fg" aria-hidden>
                  <Bell className="size-[1.35rem]" strokeWidth={1.7} />
                </span>
              </div>
              <BalanceCard cents={258000} trendPct={8} monthly={[180000, 210000, 160000, 240000, 190000, 220000, 205000, 227000]} hidden={hidden} onToggleHidden={() => setHidden((h) => !h)} />
              <QuickEntry ref={entryRef} preview initialText="Mc Donalds - 80 reais" />
              <Shortcuts onAdd={focusEntry} />
              <div className="space-y-3">
                <SectionHeading action={<SeeAll to="/planner" />}>Meu Dia</SectionHeading>
                <div className="space-y-2">
                  {demoTasks.map((t, i) => (
                    <TaskRow key={t.title} {...t} done={done[i]} onToggle={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))} />
                  ))}
                </div>
              </div>
            </Column>

            {/* Agenda */}
            <Column label="Agenda">
              <h3 className="text-lume-title font-semibold">Agenda</h3>
              <LumeSurface radius="lg" className="p-4">
                <MonthCalendar month={month} selected={selected} onChangeMonth={setMonth} onSelectDay={setSelected} today={today} />
              </LumeSurface>
              <div className="space-y-3">
                <SectionHeading>{formatDayLabel(selected, today)}</SectionHeading>
                <div className="space-y-2">
                  <AgendaRow time="09:00" title="Trabalho" />
                  <AgendaRow time="15:00" title="Faculdade" />
                  <AgendaRow time="20:00" title="Academia" />
                </div>
              </div>
              <EventCard title="Próximos eventos" subtitle="Viagem para Gramado" />
            </Column>

            {/* Finanças */}
            <Column label="Finanças" className="md:col-span-2 xl:col-span-1">
              <h3 className="text-lume-title font-semibold">Finanças</h3>
              <PeriodTabs value={period} onChange={setPeriod} />
              <SpendingDonut
                totalCents={227000}
                caption={period === 'Mensal' ? 'Gastos no mês' : period === 'Anual' ? 'Gastos no ano' : 'Gastos no período'}
                slices={[
                  { label: 'Moradia', pct: 32, color: 'var(--lume-chart-1)' },
                  { label: 'Alimentação', pct: 28, color: 'var(--lume-chart-2)' },
                  { label: 'Transporte', pct: 18, color: 'var(--lume-chart-3)' },
                  { label: 'Lazer', pct: 12, color: 'var(--lume-chart-4)' },
                  { label: 'Outros', pct: 10, color: 'var(--lume-chart-5)' },
                ]}
              />
              <LumeSurface radius="md" className="flex items-start gap-3 px-4 py-3">
                <Lightbulb className="mt-0.5 size-5 shrink-0 text-accent-4" strokeWidth={1.7} aria-hidden />
                <p className="text-lume-body">
                  Você pode economizar <span className="font-medium text-accent-4">R$ 150</span> este mês!
                </p>
              </LumeSurface>
              <div className="space-y-3">
                <SectionHeading action={<SeeAll to="/financas" label="Ver todas" />}>Últimas transações</SectionHeading>
                <TransactionRow tx={{ id: 'demo', description: "Mc Donald's", amountCents: 8000, type: 'expense', category: 'Alimentação', occurredAt: today.toISOString() }} />
              </div>
            </Column>
          </div>
        </div>
      </section>
    </div>
  )
}

function Column({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`space-y-6 ${className}`}>
      <p className="text-lume-aux font-medium uppercase tracking-[0.14em] text-[var(--lume-text-3)]">{label}</p>
      {children}
    </div>
  )
}
