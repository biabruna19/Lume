import {
  ArrowDownRight,
  ArrowUp,
  ArrowUpRight,
  CalendarDays,
  CalendarRange,
  ChartNoAxesColumnIncreasing,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  House,
  Lightbulb,
  Plane,
  Plus,
  SendHorizontal,
  Target,
  UserRound,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import { forwardRef, useState, type FormEvent } from 'react'
import { Link, NavLink } from 'react-router'

import { LumeSurface } from '@/components/visual/LumeSurface'
import { parseEntry } from '@/features/finance/parse-entry'
import { formatCents } from '@/lib/money'

/* ——— Tipografia ——— */
export function SectionHeading({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <h3 className="text-lume-section font-semibold text-white">{children}</h3>
      {action}
    </div>
  )
}
export function SeeAll({ to, label = 'Ver tudo' }: { to: string; label?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-0.5 text-lume-aux font-medium text-[var(--lume-violet-light)] hover:text-white">
      {label} <ChevronRight className="size-3.5" aria-hidden />
    </Link>
  )
}

/* ——— Saldo ——— */
const BARS = [14, 30, 22, 46, 38, 62, 52, 88]
export function BalanceCard({ cents, trendPct }: { cents: number; trendPct: number }) {
  const [hidden, setHidden] = useState(false)
  return (
    <LumeSurface look="feature" className="relative overflow-hidden px-5 py-4">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-lume-body text-white/80">
            Saldo disponível
            <button type="button" onClick={() => setHidden((h) => !h)} aria-label={hidden ? 'Mostrar saldo' : 'Ocultar saldo'} aria-pressed={hidden}
              className="-m-2 inline-flex size-8 items-center justify-center rounded-full text-white/55 hover:text-white">
              {hidden ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
            </button>
          </div>
          <p className="mt-1.5 text-lume-amount font-semibold tracking-tight">{hidden ? 'R$ ••••' : formatCents(cents)}</p>
          <p className="mt-3 inline-flex items-center gap-1 text-lume-body font-medium text-white/90">
            <ArrowUp className="size-4 text-[#5eead4]" aria-hidden />+{trendPct}%
            <span className="font-normal text-white/55">vs. mês passado</span>
          </p>
        </div>
        <div aria-hidden className="flex h-[4.5rem] shrink-0 items-end gap-[5px]">
          {BARS.map((h, i) => (
            <span key={i} className="w-[8px] rounded-t-[3px]" style={{ height: `${h}%`, background: 'var(--lume-grad-bar)', opacity: 0.55 + (i / BARS.length) * 0.45 }} />
          ))}
        </div>
      </div>
    </LumeSurface>
  )
}

/* ——— Lançamento rápido (destaque) ——— */
export const QuickEntry = forwardRef<HTMLInputElement>(function QuickEntry(_, ref) {
  const [text, setText] = useState('Mc Donalds - 80 reais')
  const [status, setStatus] = useState('')
  const parsed = parseEntry(text)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setStatus(parsed ? `Entendido: ${parsed.description}, ${formatCents(parsed.amountCents)} em ${parsed.category}. Na prévia nada é salvo.` : 'Escreva uma descrição e um valor, ex.: "Uber 23,50".')
  }
  return (
    <form onSubmit={submit} className="space-y-2">
      <label htmlFor="quick-entry" className="text-lume-aux font-medium uppercase tracking-[0.08em] text-[var(--lume-text-2)]">
        Lançamento rápido
      </label>
      <div className="flex items-center gap-2 rounded-[var(--lume-radius-md)] border border-[color-mix(in_oklab,var(--lume-violet)_35%,transparent)] bg-[var(--lume-surface)] p-1.5 pl-4 shadow-[0_0_0_4px_color-mix(in_oklab,var(--lume-purple)_10%,transparent)] focus-within:border-[var(--lume-violet)]">
        <input
          ref={ref}
          id="quick-entry"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setStatus('')
          }}
          placeholder='Ex.: "Mc Donalds - 80 reais"'
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-lume-card text-white placeholder:text-[var(--lume-text-3)] focus:outline-none"
        />
        <button type="submit" aria-label="Lançar" className="lume-grad-button grid size-10 shrink-0 place-items-center rounded-[0.8rem] text-white shadow-[var(--lume-shadow-glow)] active:scale-95">
          <SendHorizontal className="size-[1.1rem]" aria-hidden />
        </button>
      </div>
      <div className="flex min-h-7 flex-wrap items-center gap-1.5 text-lume-aux" aria-live="polite">
        {parsed ? (
          <>
            <Chip>{parsed.type === 'expense' ? <ArrowDownRight className="size-3.5 text-[var(--lume-coral)]" aria-hidden /> : <ArrowUpRight className="size-3.5 text-[#5eead4]" aria-hidden />}{parsed.type === 'expense' ? 'Despesa' : 'Entrada'}</Chip>
            <Chip>{parsed.description}</Chip>
            <Chip strong>{formatCents(parsed.amountCents)}</Chip>
            <Chip>{parsed.category}</Chip>
          </>
        ) : (
          <span className="text-[var(--lume-text-3)]">Escreva o que gastou e quanto. O LUME entende o resto.</span>
        )}
      </div>
      {status ? <p role="status" className="text-lume-aux text-[var(--lume-text-2)]">{status}</p> : null}
    </form>
  )
})
function Chip({ children, strong }: { children: React.ReactNode; strong?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border border-[var(--lume-border)] bg-[var(--lume-black-2)] px-2.5 py-1 ${strong ? 'font-semibold text-white' : 'text-[var(--lume-text-2)]'}`}>
      {children}
    </span>
  )
}

/* ——— Atalhos ——— */
export function Shortcuts({ onAdd }: { onAdd: () => void }) {
  return (
    <nav aria-label="Atalhos" className="grid grid-cols-4 gap-2">
      <Shortcut label="Adicionar" onClick={onAdd} primary icon={Plus} />
      <Shortcut label="Agenda" to="/agenda" icon={CalendarDays} />
      <Shortcut label="Metas" to="/metas" icon={Target} />
      <Shortcut label="Relatórios" to="/financas" icon={ChartNoAxesColumnIncreasing} />
    </nav>
  )
}
function Shortcut({ label, icon: Icon, to, onClick, primary }: { label: string; icon: LucideIcon; to?: string; onClick?: () => void; primary?: boolean }) {
  const inner = (
    <>
      <span className="grid size-14 place-items-center rounded-[var(--lume-radius-md)] border border-[var(--lume-border)] bg-[var(--lume-surface)] transition group-hover:border-[var(--lume-border-strong)] group-active:scale-90">
        {primary ? (
          <span className="lume-grad-button grid size-8 place-items-center rounded-full text-white shadow-[var(--lume-shadow-glow)]">
            <Icon className="size-[1.1rem]" strokeWidth={2.6} aria-hidden />
          </span>
        ) : (
          <Icon className="size-6 text-[var(--lume-violet-light)]" strokeWidth={1.7} aria-hidden />
        )}
      </span>
      <span className="text-lume-aux text-white/90">{label}</span>
    </>
  )
  const cls = 'group flex flex-col items-center gap-2'
  return to ? <Link to={to} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>
}

/* ——— Linhas de tarefa / compromisso ——— */
export function TaskRow({ title, meta, defaultDone = false }: { title: string; meta: string; defaultDone?: boolean }) {
  const [done, setDone] = useState(defaultDone)
  return (
    <LumeSurface radius="md" className="flex items-center gap-3.5 px-4 py-3">
      <button type="button" role="checkbox" aria-checked={done} aria-label={title} onClick={() => setDone((d) => !d)}
        className={`grid size-[1.375rem] shrink-0 place-items-center rounded-[0.45rem] border-[1.5px] transition ${done ? 'border-transparent lume-grad-button' : 'border-[var(--lume-violet-light)]/70'}`}>
        {done ? <Check className="size-3.5 text-white" strokeWidth={3} aria-hidden /> : null}
      </button>
      <div className="min-w-0">
        <p className={`truncate text-lume-card font-medium ${done ? 'text-[var(--lume-text-2)] line-through decoration-[var(--lume-text-3)]' : 'text-white'}`}>{title}</p>
        <p className="text-lume-aux text-[var(--lume-text-3)]">{meta}</p>
      </div>
    </LumeSurface>
  )
}

export function AgendaRow({ time, title }: { time: string; title: string }) {
  return (
    <LumeSurface radius="md" className="flex items-center gap-3.5 px-4 py-3">
      <span className="grid size-[1.375rem] shrink-0 place-items-center rounded-full border-[1.5px] border-[var(--lume-violet-light)]/80">
        <Check className="size-3 text-[var(--lume-violet-light)]" strokeWidth={3} aria-hidden />
      </span>
      <span className="w-12 text-lume-body tabular-nums text-[var(--lume-text-2)]">{time}</span>
      <span className="text-lume-card font-medium text-white">{title}</span>
    </LumeSurface>
  )
}

export function EventCard({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <LumeSurface look="event" className="flex items-center gap-4 px-4 py-3.5">
      <Plane className="size-7 shrink-0 -rotate-12 text-[var(--lume-violet-light)]" strokeWidth={1.6} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-lume-aux font-medium uppercase tracking-[0.08em] text-white/60">{title}</p>
        <p className="truncate text-lume-card font-medium">{subtitle}</p>
      </div>
      <ChevronRight className="size-4 text-white/50" aria-hidden />
    </LumeSurface>
  )
}

/* ——— Semana (datas reais da semana atual) ——— */
const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
export function WeekStrip({ today }: { today: Date }) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay())
  const [sel, setSel] = useState(today.getDay())
  return (
    <div className="grid grid-cols-7 gap-1 text-center">
      {WD.map((d, i) => {
        const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
        const on = sel === i
        return (
          <button key={i} type="button" onClick={() => setSel(i)} aria-pressed={on}
            className="flex flex-col items-center gap-2 rounded-xl py-1">
            <span className="text-lume-aux text-[var(--lume-text-3)]">{d}</span>
            <span className={`grid size-9 place-items-center rounded-[0.7rem] text-lume-body font-medium transition ${on ? 'bg-[var(--lume-purple)] text-white shadow-[var(--lume-shadow-glow)]' : 'text-white/90 hover:bg-[var(--lume-surface)]'}`}>
              {date.getDate()}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/* ——— Finanças ——— */
const PERIODS = ['Mensal', 'Anual', 'Personalizado'] as const
export function Segmented({ value, onChange }: { value: string; onChange: (v: (typeof PERIODS)[number]) => void }) {
  return (
    <div role="tablist" aria-label="Período" className="flex gap-2">
      {PERIODS.map((p) => (
        <button key={p} type="button" role="tab" aria-selected={value === p} onClick={() => onChange(p)}
          className={`min-h-9 rounded-full px-4 text-lume-body font-medium transition ${value === p ? 'bg-[var(--lume-purple)] text-white shadow-[var(--lume-shadow-glow)]' : 'border border-[var(--lume-border)] bg-[var(--lume-surface)] text-white/80 hover:text-white'}`}>
          {p}
        </button>
      ))}
    </div>
  )
}

export type Slice = { label: string; pct: number; color: string }
export function SpendingDonut({ totalCents, caption, slices }: { totalCents: number; caption: string; slices: Slice[] }) {
  const R = 40
  const L = 2 * Math.PI * R
  const offsets = slices.map((_, i) => slices.slice(0, i).reduce((sum, s) => sum + (s.pct / 100) * L, 0))
  return (
    <div className="flex flex-col items-center gap-5 md:flex-row md:justify-center md:gap-12 xl:flex-col xl:gap-5">
      <div className="relative grid size-44 shrink-0 place-items-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--lume-graphite)" strokeWidth="11" />
          {slices.map((s, i) => (
            <circle key={s.label} cx="50" cy="50" r={R} fill="none" stroke={s.color} strokeWidth="11" strokeDasharray={`${Math.max(0, (s.pct / 100) * L - 1.2)} ${L}`} strokeDashoffset={-offsets[i]} />
          ))}
        </svg>
        <div className="text-center">
          <p className="text-[1.375rem] font-semibold tracking-tight">{formatCents(totalCents).replace(/,00$/, '')}</p>
          <p className="text-lume-aux text-[var(--lume-text-2)]">{caption}</p>
        </div>
      </div>
      <ul className="w-full max-w-sm space-y-2.5 px-2 xl:max-w-none">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center gap-3 text-lume-body">
            <span className="size-2.5 rounded-full" style={{ background: s.color }} aria-hidden />
            <span className="flex-1 text-white/90">{s.label}</span>
            <span className="tabular-nums text-white">{s.pct}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function TipCard({ children }: { children: React.ReactNode }) {
  return (
    <LumeSurface className="flex items-center gap-4 border-[color-mix(in_oklab,var(--lume-magenta)_22%,transparent)] bg-[color-mix(in_oklab,var(--lume-purple)_10%,var(--lume-black-2))] px-4 py-3.5">
      <Lightbulb className="size-7 shrink-0 text-[var(--lume-coral)]" strokeWidth={1.6} aria-hidden />
      <div className="min-w-0 flex-1 text-lume-body">{children}</div>
      <ChevronRight className="size-4 text-[var(--lume-violet-light)]" aria-hidden />
    </LumeSurface>
  )
}

export function TransactionRow({ name, cents, category, date }: { name: string; cents: number; category: string; date: string }) {
  return (
    <LumeSurface radius="md" className="flex items-center gap-3.5 px-4 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[color-mix(in_oklab,var(--lume-coral)_85%,#000)]">
        <Utensils className="size-[1.1rem] text-white" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-lume-card font-medium">{name}</p>
        <p className="text-lume-aux text-[var(--lume-text-3)]">
          <span className="text-[var(--lume-violet-light)]">{formatCents(cents)}</span> • {category}
        </p>
      </div>
      <span className="text-lume-aux tabular-nums text-[var(--lume-text-3)]">{date}</span>
    </LumeSurface>
  )
}

/* ——— Barra de navegação ——— */
const TABS: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/', label: 'Início', icon: House, end: true },
  { to: '/planner', label: 'Planner', icon: CalendarRange },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/perfil', label: 'Perfil', icon: UserRound },
]
export function NavBarPreview({ activeIndex = 0, onPlus }: { activeIndex?: number; onPlus: () => void }) {
  const tab = (i: number) => {
    const { to, label, icon: Icon, end } = TABS[i]
    const on = i === activeIndex
    return (
      <NavLink key={to} to={to} end={end} className="flex min-h-12 flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium">
        <Icon className={`size-[1.35rem] ${on ? 'text-[var(--lume-violet)]' : 'text-[var(--lume-text-3)]'}`} fill={on ? 'currentColor' : 'none'} fillOpacity={on ? 0.85 : 0} strokeWidth={on ? 2 : 1.6} aria-hidden />
        <span className={on ? 'text-[var(--lume-violet)]' : 'text-[var(--lume-text-3)]'}>{label}</span>
      </NavLink>
    )
  }
  return (
    <nav aria-label="Exemplo de navegação" className="flex h-16 items-center rounded-[var(--lume-radius-lg)] border border-[var(--lume-border)] bg-[color-mix(in_oklab,var(--lume-black-2)_92%,var(--lume-purple))] px-2">
      {tab(0)}
      {tab(1)}
      <div className="flex flex-1 justify-center">
        <button type="button" onClick={onPlus} aria-label="Ação rápida"
          className="-mt-5 grid size-[3.25rem] place-items-center rounded-full text-white shadow-[var(--lume-shadow-glow-strong)] ring-4 ring-[var(--lume-black)] active:scale-90"
          style={{ background: 'radial-gradient(circle at 35% 28%, var(--lume-violet), var(--lume-purple) 65%)' }}>
          <Plus className="size-6" strokeWidth={2.4} aria-hidden />
        </button>
      </div>
      {tab(2)}
      {tab(3)}
    </nav>
  )
}
