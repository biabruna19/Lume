import { BellRing, CalendarCheck, ChevronLeft, CreditCard, ListChecks, PieChart, Receipt, Smartphone, Sparkles, Target, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'

import { SelectField } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { useAuth } from '@/features/auth/use-auth'
import { centsToInput, parseMoneyInput } from '@/features/finance/money-input'
import { disablePush, enablePush, pushStatus, testHere, type PushStatus } from '@/features/notifications/push'
import { OPTIONS, settingsStore, useNotificationSettings, type NotificationSettings } from '@/features/notifications/settings'
import { supabaseCloudApi } from '@/features/sync/cloud-api'
import { weekdayNames } from '@/lib/dates'
import { supabase } from '@/lib/supabase'

const minutesLabel = (m: number) => (m === 0 ? 'Na hora' : m === 1440 ? '1 dia antes' : m >= 60 ? `${m / 60} h antes` : `${m} min antes`)
const daysLabel = (d: number) => (d === 0 ? 'No dia' : d === 1 ? '1 dia antes' : `${d} dias antes`)
const overdueLabel: Record<NotificationSettings['bills']['overdue'], string> = { daily: 'Todo dia (até 7 dias)', every3: 'A cada 3 dias', once: 'Uma vez', off: 'Não lembrar' }

/** Preferências de avisos: canal (celular) e antecedência/frequência de cada tipo. */
export function NotificationsPage() {
  const s = useNotificationSettings()
  return (
    <div className="space-y-6 pt-5 lg:pt-2">
      <Link to="/perfil" className="-ml-2 inline-flex min-h-10 items-center gap-0.5 rounded-full px-2 text-lume-body font-medium text-fg-2 hover:text-fg">
        <ChevronLeft className="size-5" aria-hidden /> Perfil
      </Link>
      <PageHeader title="Notificações" subtitle="Escolha o que avisar e com quanta antecedência." />

      <div className="grid gap-6 lg:grid-cols-2 lg:gap-10">
        <div className="space-y-4">
          <PushCard />
          <p className="text-lume-aux text-fg-3">O sino no topo do app mostra os mesmos avisos enquanto você usa o LUME, mesmo sem ativar no celular.</p>
        </div>

        <div className="space-y-3">
          <Group icon={Receipt} title="Contas a pagar e faturas" on={s.bills.on} onToggle={(on) => settingsStore.update({ bills: { on } })}>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Avisar" value={s.bills.daysBefore} onChange={(e) => settingsStore.update({ bills: { daysBefore: Number(e.target.value) } })}>
                {OPTIONS.billDays.map((d) => <option key={d} value={d}>{daysLabel(d)}</option>)}
              </SelectField>
              <TimeField label="Horário" value={s.bills.time} onChange={(time) => settingsStore.update({ bills: { time } })} />
            </div>
            <SelectField label="Se atrasar, lembrar" value={s.bills.overdue} onChange={(e) => settingsStore.update({ bills: { overdue: e.target.value as NotificationSettings['bills']['overdue'] } })}>
              {OPTIONS.overdue.map((o) => <option key={o} value={o}>{overdueLabel[o]}</option>)}
            </SelectField>
          </Group>

          <Group icon={CalendarCheck} title="Compromissos" on={s.events.on} onToggle={(on) => settingsStore.update({ events: { on } })}>
            <SelectField label="Avisar" value={s.events.minutesBefore} onChange={(e) => settingsStore.update({ events: { minutesBefore: Number(e.target.value) } })}
              hint="Compromissos de dia inteiro: às 8h do dia (ou às 20h da véspera, com “1 dia antes”).">
              {OPTIONS.eventMinutes.map((m) => <option key={m} value={m}>{minutesLabel(m)}</option>)}
            </SelectField>
          </Group>

          <Group icon={ListChecks} title="Tarefas com horário" on={s.tasks.on} onToggle={(on) => settingsStore.update({ tasks: { on } })}>
            <SelectField label="Avisar" value={s.tasks.minutesBefore} onChange={(e) => settingsStore.update({ tasks: { minutesBefore: Number(e.target.value) } })}>
              {OPTIONS.taskMinutes.map((m) => <option key={m} value={m}>{minutesLabel(m)}</option>)}
            </SelectField>
          </Group>

          <Group icon={Sparkles} title="Hábitos" on={s.habits.on} onToggle={(on) => settingsStore.update({ habits: { on } })}>
            <TimeField label="Lembrar dos que faltam às" value={s.habits.time} onChange={(time) => settingsStore.update({ habits: { time } })} />
          </Group>

          <Group icon={Target} title="Metas com prazo" on={s.goals.on} onToggle={(on) => settingsStore.update({ goals: { on } })}>
            <SelectField label="Avisar" value={s.goals.daysBefore} onChange={(e) => settingsStore.update({ goals: { daysBefore: Number(e.target.value) } })} hint="E de novo no dia do prazo.">
              {OPTIONS.goalDays.map((d) => <option key={d} value={d}>{daysLabel(d)}</option>)}
            </SelectField>
          </Group>

          <Group icon={CreditCard} title="Limites de gastos" on={s.spending.on} onToggle={(on) => settingsStore.update({ spending: { on } })}>
            <LimitField value={s.spending.monthlyLimitCents} />
            <SelectField label="Cartão: avisar ao usar" value={s.spending.cardPct} onChange={(e) => settingsStore.update({ spending: { cardPct: Number(e.target.value) } })}>
              {OPTIONS.cardPct.map((p) => <option key={p} value={p}>{p}% do limite</option>)}
            </SelectField>
          </Group>

          <Group icon={BellRing} title="Resumo semanal" on={s.weekly.on} onToggle={(on) => settingsStore.update({ weekly: { on } })}>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Dia" value={s.weekly.weekday} onChange={(e) => settingsStore.update({ weekly: { weekday: Number(e.target.value) } })}>
                {weekdayNames.map((n, i) => <option key={n} value={i}>{n}</option>)}
              </SelectField>
              <TimeField label="Horário" value={s.weekly.time} onChange={(time) => settingsStore.update({ weekly: { time } })} />
            </div>
          </Group>

          <Group icon={PieChart} title="Fechamento mensal" on={s.monthly.on} onToggle={(on) => settingsStore.update({ monthly: { on } })}>
            <TimeField label="No dia 1, às" value={s.monthly.time} onChange={(time) => settingsStore.update({ monthly: { time } })} />
          </Group>
        </div>
      </div>
    </div>
  )
}

function Group({ icon: Icon, title, on, onToggle, children }: { icon: LucideIcon; title: string; on: boolean; onToggle: (on: boolean) => void; children: ReactNode }) {
  return (
    <LumeSurface radius="md" className="space-y-3 px-4 py-3">
      <div className="flex items-center gap-3">
        <Icon className="size-5 shrink-0 text-accent-2" aria-hidden />
        <span className="flex-1 text-lume-card font-medium">{title}</span>
        <Toggle label={title} on={on} onChange={onToggle} />
      </div>
      {on ? <div className="space-y-3 pb-1">{children}</div> : null}
    </LumeSurface>
  )
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? 'bg-accent' : 'bg-surface-3'}`}>
      <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-[left] ${on ? 'left-[1.375rem]' : 'left-0.5'}`} />
    </button>
  )
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-lume-body font-medium">{label}</span>
      <input type="time" value={value} onChange={(e) => e.target.value && onChange(e.target.value)}
        className="block min-h-12 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 text-base text-fg [color-scheme:dark] in-data-[mode=light]:[color-scheme:light] focus:border-accent focus:outline-none" />
    </label>
  )
}

/** Limite de gastos do mês (opcional): salva ao sair do campo. */
function LimitField({ value }: { value: number | null }) {
  const [text, setText] = useState(value ? centsToInput(value) : '')
  const [error, setError] = useState('')
  const save = () => {
    if (!text.trim()) return settingsStore.update({ spending: { monthlyLimitCents: null } })
    const cents = parseMoneyInput(text)
    if (!cents) return setError('Valor inválido. Ex.: 3.000,00')
    setError('')
    settingsStore.update({ spending: { monthlyLimitCents: cents } })
  }
  return (
    <label className="block space-y-1.5">
      <span className="text-lume-body font-medium">Limite de gastos do mês (opcional)</span>
      <input inputMode="decimal" value={text} placeholder="Ex.: 3.000,00" onChange={(e) => { setText(e.target.value); setError('') }} onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="block min-h-12 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 text-base text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none" />
      <span className={`block text-lume-aux ${error ? 'text-[var(--lume-danger)]' : 'text-fg-3'}`}>{error || 'Aviso ao chegar em 80% e ao passar do limite.'}</span>
    </label>
  )
}

const statusText: Record<PushStatus, string> = {
  unsupported: 'Este navegador não recebe avisos fora do app. No Android, use o Chrome; no computador, Chrome, Edge ou Firefox.',
  'ios-install': 'No iPhone e no iPad, os avisos só funcionam com o LUME instalado: toque em Compartilhar → “Adicionar à Tela de Início” e abra o LUME por lá (iOS 16.4 ou mais novo).',
  'no-key': 'Os avisos no celular ainda não foram configurados nesta publicação do app (falta a chave pública de notificações).',
  denied: 'As notificações do LUME estão bloqueadas. Libere nas configurações do navegador ou do aparelho e volte aqui.',
  off: 'Receba os avisos mesmo com o app fechado.',
  on: 'Ativado neste aparelho.',
}

function PushCard() {
  const { session, enabled } = useAuth()
  const api = useMemo(() => (supabase && session ? supabaseCloudApi(supabase, session.user.id) : null), [session])
  const [status, setStatus] = useState<PushStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    let alive = true
    pushStatus().then((s) => alive && setStatus(s)).catch(() => alive && setStatus('unsupported'))
    return () => {
      alive = false
    }
  }, [])

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true)
    setMsg(null)
    try {
      await fn()
      setMsg({ ok: true, text: ok })
      setStatus(await pushStatus())
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Não foi possível concluir.' })
    } finally {
      setBusy(false)
    }
  }

  const needsAccount = !api
  return (
    <LumeSurface radius="lg" className="space-y-3 p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-[0.9rem] bg-accent-soft text-accent-2"><Smartphone className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="text-lume-card font-medium">Avisos no celular</p>
          <p className="text-lume-body text-fg-2">{status ? statusText[status] : 'Verificando…'}</p>
        </div>
      </div>
      {status === 'off' && needsAccount ? (
        <p className="text-lume-aux text-fg-3">{enabled ? 'Entre na sua conta (em Perfil) para ativar: os avisos saem do servidor, com base nos seus dados sincronizados.' : 'Disponível quando o app estiver ligado a uma conta.'}</p>
      ) : null}
      {status === 'off' && api ? (
        <LumeButton type="button" className="w-full" disabled={busy} onClick={() => run(() => enablePush(api), 'Pronto! Este aparelho vai receber os avisos.')}>Ativar neste aparelho</LumeButton>
      ) : null}
      {status === 'on' ? (
        <div className="flex flex-wrap gap-2">
          <LumeButton type="button" variant="secondary" disabled={busy} onClick={() => run(testHere, 'Aviso de teste enviado para este aparelho.')}>Testar aqui</LumeButton>
          {api ? <LumeButton type="button" variant="link" disabled={busy} onClick={() => run(() => disablePush(api), 'Este aparelho não vai mais receber avisos.')}>Desativar</LumeButton> : null}
        </div>
      ) : null}
      {msg ? <p role={msg.ok ? 'status' : 'alert'} className={`text-lume-body ${msg.ok ? 'text-fg-2' : 'text-[var(--lume-danger)]'}`}>{msg.text}</p> : null}
    </LumeSurface>
  )
}
