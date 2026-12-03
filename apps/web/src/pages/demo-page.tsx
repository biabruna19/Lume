import { Bell, CalendarDays, Heart, ListChecks, Repeat, Sparkles, Target, Wallet } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'

import { LumeBackground } from '@/components/visual/LumeBackground'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeLogo } from '@/components/visual/LumeLogo'
import {
  AgendaRow,
  BalanceCard,
  EventCard,
  NavBarPreview,
  QuickEntry,
  SectionHeading,
  SeeAll,
  Segmented,
  Shortcuts,
  SpendingDonut,
  TaskRow,
  TipCard,
  TransactionRow,
  WeekStrip,
} from '@/features/design-preview/preview-parts'
import { usePreferences } from '@/features/preferences/use-preferences'
import { formatDayLabel } from '@/lib/dates'

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties

/**
 * Tela de demonstração da nova identidade (para aprovação antes de levar ao app).
 * Fundo, ondas SVG, logo e os componentes principais, em celular, tablet e computador.
 * Os valores são ilustrativos e a rota só existe em desenvolvimento/prévia.
 */
export function DemoPage() {
  const navigate = useNavigate()
  const { preferences } = usePreferences()
  const name = preferences.displayName.split(' ')[0] || 'Beatriz'
  const [loginNotice, setLoginNotice] = useState(false)
  const [period, setPeriod] = useState<'Mensal' | 'Anual' | 'Personalizado'>('Mensal')
  const [today] = useState(() => new Date())
  const entryRef = useRef<HTMLInputElement>(null)
  const focusEntry = () => {
    entryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    entryRef.current?.focus({ preventScroll: true })
  }

  const actions = (
    <>
      <LumeButton className="w-full max-w-[17rem] lg:w-56" onClick={() => navigate('/')}>Começar</LumeButton>
      <LumeButton variant="link" aria-expanded={loginNotice} onClick={() => setLoginNotice((v) => !v)}>Entrar</LumeButton>
      {loginNotice ? (
        <p role="status" className="animate-fade-in basis-full text-center text-lume-aux text-[var(--lume-text-2)] lg:text-left">
          O login com conta chega na próxima etapa.
        </p>
      ) : null}
    </>
  )

  return (
    <div className="min-h-dvh bg-[var(--lume-black)] font-sans text-white antialiased">
      {/* ——— 1. Abertura: fundo, ondas e logo ——— */}
      <section className="relative isolate flex min-h-[100svh] select-none flex-col overflow-hidden" aria-label="Abertura">
        <LumeBackground variant="hero" />

        {/* retrato: celular e tablet em pé */}
        <div className="relative z-10 flex flex-1 flex-col items-center px-6 pt-[max(11svh,4rem)] landscape:hidden">
          <div className="animate-rise" style={delay(0)}>
            <LumeLogo size="lg" interactive className="md:text-[5.5rem]" />
          </div>
          <div className="flex-1" />
          <div className="animate-rise flex w-full flex-col items-center gap-2 pb-[calc(2.25rem+env(safe-area-inset-bottom))]" style={delay(300)}>
            {actions}
          </div>
        </div>

        {/* paisagem: computador e tablet deitado — composição da prancha */}
        <div className="relative z-10 mx-auto grid w-full max-w-[1320px] flex-1 items-center gap-12 px-[6vw] py-16 portrait:hidden lg:grid-cols-[1.35fr_1fr]">
          <div className="animate-rise pl-[4vw] lg:-mt-[6svh]" style={delay(0)}>
            <LumeLogo size="xl" layout="inline" interactive />
            <div className="mt-12 flex flex-wrap items-center gap-3 pl-[0.2em]">{actions}</div>
          </div>
          <div className="animate-rise hidden max-w-md lg:-mt-[6svh] border-l border-[var(--lume-border-strong)] pl-12 lg:block" style={delay(200)}>
            <p className="text-[clamp(1.25rem,0.9rem+0.8vw,1.7rem)] font-light leading-snug text-[color-mix(in_oklab,var(--lume-violet-light)_75%,white)]">
              Um assistente pessoal completo para organizar sua vida, planejar seus sonhos e cuidar do seu dinheiro.
            </p>
            <ul className="mt-8 grid grid-cols-2 gap-3" aria-label="Recursos">
              {[
                [CalendarDays, 'Planejamento'],
                [Target, 'Metas'],
                [ListChecks, 'Tarefas'],
                [Repeat, 'Hábitos'],
                [Wallet, 'Finanças'],
                [Sparkles, 'Assistente IA'],
              ].map(([Icon, label]) => {
                const I = Icon as typeof Target
                return (
                  <li key={label as string} className="flex items-center gap-3 rounded-full border border-[var(--lume-border-strong)] bg-[color-mix(in_oklab,var(--lume-black-2)_80%,transparent)] px-4 py-2.5 text-lume-body backdrop-blur-sm">
                    <I className="size-5 text-[var(--lume-violet)]" strokeWidth={1.8} aria-hidden />
                    {label as string}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </section>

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
                <span className="grid size-10 place-items-center rounded-full text-white/90" aria-hidden>
                  <Bell className="size-[1.35rem]" strokeWidth={1.7} />
                </span>
              </div>
              <BalanceCard cents={258000} trendPct={8} />
              <QuickEntry ref={entryRef} />
              <Shortcuts onAdd={focusEntry} />
              <div className="space-y-3">
                <SectionHeading action={<SeeAll to="/planner" />}>Meu Dia</SectionHeading>
                <div className="space-y-2">
                  <TaskRow title="Estudar para a prova" meta="Hoje • 09:00" />
                  <TaskRow title="Pagar conta de luz" meta="Hoje • 18:00" />
                  <TaskRow title="Treino na academia" meta="Hoje • 20:00" defaultDone />
                </div>
              </div>
            </Column>

            {/* Agenda */}
            <Column label="Agenda">
              <h3 className="text-lume-title font-semibold">Agenda</h3>
              <WeekStrip today={today} />
              <div className="space-y-3">
                <SectionHeading>{formatDayLabel(today, today)}</SectionHeading>
                <div className="space-y-2">
                  <AgendaRow time="09:00" title="Trabalho" />
                  <AgendaRow time="15:00" title="Faculdade" />
                  <AgendaRow time="20:00" title="Academia" />
                </div>
              </div>
              <EventCard title="Próximos eventos" subtitle="Viagem para Gramado" />
              <div className="space-y-3">
                <SectionHeading>Navegação</SectionHeading>
                <NavBarPreview onPlus={focusEntry} />
              </div>
            </Column>

            {/* Finanças */}
            <Column label="Finanças" className="md:col-span-2 xl:col-span-1">
              <h3 className="text-lume-title font-semibold">Finanças</h3>
              <Segmented value={period} onChange={setPeriod} />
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
              <TipCard>
                Você pode economizar <span className="font-medium text-[var(--lume-coral)]">R$ 150</span> este mês!
              </TipCard>
              <div className="space-y-3">
                <SectionHeading action={<SeeAll to="/financas" label="Ver todas" />}>Últimas transações</SectionHeading>
                <TransactionRow name="Mc Donald's" cents={8000} category="Alimentação" date="03/12" />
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
