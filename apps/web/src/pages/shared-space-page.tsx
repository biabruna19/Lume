import { Check, Link2, Mail, MessageCircle, Plus, Trash2, UserMinus, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'

import { Field } from '@/components/ui/field'
import { BackLink, PageHeader, SectionTitle } from '@/components/ui/page-header'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { parseMoneyInput } from '@/features/finance/money-input'
import { agendaOrder, goalSaved, inviteLink, isEmail, KIND_LABEL, summaryText, type SharedItem, type SharedSpace } from '@/features/shared/shared-api'
import { useRemote, useSharedApi } from '@/features/shared/use-shared'
import { formatCents } from '@/lib/money'
import { shareText } from '@/lib/share'

const br = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

/** Um compartilhado: itens, quem participa e convites. */
export function SharedSpacePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { api, userId } = useSharedApi()
  const key = api ? id : null
  const space = useRemote(key, () => api!.space(id))
  const items = useRemote(key && `${key}:items`, () => api!.items(id))
  const members = useRemote(key && `${key}:members`, () => api!.members(id))
  const invites = useRemote(key && `${key}:invites`, () => api!.invites(id))
  const [inviting, setInviting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const s = space.data
  if (!s) {
    return (
      <div className="space-y-6">
        <BackLink to="/compartilhados" label="Compartilhados" />
        {space.error ? (
          <p role="alert" className="text-lume-aux text-danger">{space.error}</p>
        ) : !api || space.loaded ? (
          <p className="text-lume-body text-fg-2">Este compartilhado não existe mais ou você não participa dele.</p>
        ) : (
          <p className="text-lume-body text-fg-3" aria-busy="true">Carregando…</p>
        )}
      </div>
    )
  }
  if (!api) return null

  const owner = s.owner_id === userId
  const list = items.data ?? []
  const nameOf = (uid: string) => (uid === userId ? 'você' : members.data?.find((m) => m.user_id === uid)?.display_name || 'alguém')

  const act = async (fn: () => Promise<unknown>, after: () => Promise<void> = items.reload) => {
    try {
      await fn()
      setError(null)
      await after()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar.')
    }
  }

  return (
    <div className="space-y-6">
      <BackLink to="/compartilhados" label="Compartilhados" />
      <PageHeader title={s.name} subtitle={`${KIND_LABEL[s.kind]} · ${members.data?.length ?? 1} ${members.data?.length === 1 ? 'pessoa' : 'pessoas'}`} />

      <div className="grid grid-cols-2 gap-2">
        <LumeButton variant="secondary" onClick={() => setInviting(true)}><Plus className="size-4" aria-hidden /> Convidar</LumeButton>
        <LumeButton variant="secondary" onClick={() => void shareText(summaryText(s, list), s.name)}><MessageCircle className="size-4" aria-hidden /> Enviar resumo</LumeButton>
      </div>

      {error ? <p role="alert" className="text-lume-aux text-danger">{error}</p> : null}

      {s.kind === 'list' ? <ListItems items={list} nameOf={nameOf} act={act} api={api} spaceId={s.id} /> : null}
      {s.kind === 'goal' ? <GoalItems space={s} items={list} nameOf={nameOf} act={act} api={api} /> : null}
      {s.kind === 'agenda' ? <AgendaItems items={list} nameOf={nameOf} act={act} api={api} spaceId={s.id} /> : null}

      <section className="space-y-3">
        <SectionTitle>Quem participa</SectionTitle>
        <ul className="space-y-2">
          {(members.data ?? []).map((m) => (
            <li key={m.user_id} className="flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 py-2.5">
              <span aria-hidden className="grid size-8 place-items-center rounded-full bg-accent-soft text-lume-aux font-semibold text-accent-2">{(m.display_name.trim()[0] ?? '?').toUpperCase()}</span>
              <span className="min-w-0 flex-1 truncate text-lume-body">{m.user_id === userId ? `${m.display_name || 'Você'} (você)` : m.display_name || 'Sem nome'}{m.user_id === s.owner_id ? ' · criou' : ''}</span>
              {owner && m.user_id !== userId ? (
                <button type="button" aria-label={`Remover ${m.display_name}`} onClick={() => void act(() => api.removeMember(s.id, m.user_id), members.reload)} className="grid size-9 place-items-center rounded-full text-fg-3 hover:bg-surface-2 hover:text-fg">
                  <UserMinus className="size-4" aria-hidden />
                </button>
              ) : null}
            </li>
          ))}
          {(invites.data ?? []).map((i) => (
            <li key={i.id} className="flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-dashed border-line px-4 py-2.5">
              <Mail className="size-4 text-fg-3" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-lume-body text-fg-2">{i.email} · convite enviado</span>
              <button type="button" aria-label={`Cancelar convite de ${i.email}`} onClick={() => void act(() => api.cancelInvite(i.id), invites.reload)} className="grid size-9 place-items-center rounded-full text-fg-3 hover:bg-surface-2 hover:text-fg">
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </section>

      {owner ? (
        <LumeButton variant="link" className="w-full !text-[var(--lume-danger)]" onClick={() => { if (window.confirm(`Apagar "${s.name}" para todos?`)) void act(() => api.remove(s.id), async () => navigate('/compartilhados')) }}>
          <Trash2 className="size-4" aria-hidden /> Apagar para todos
        </LumeButton>
      ) : (
        <LumeButton variant="link" className="w-full !text-[var(--lume-danger)]" onClick={() => { if (window.confirm(`Sair de "${s.name}"?`)) void act(() => api.removeMember(s.id, userId!), async () => navigate('/compartilhados')) }}>
          Sair deste compartilhado
        </LumeButton>
      )}

      <Sheet open={inviting} onClose={() => setInviting(false)} title="Convidar">
        {inviting ? <InviteForm space={s} onEmail={(email) => act(() => api.inviteEmail(s.id, email), invites.reload)} /> : null}
      </Sheet>
    </div>
  )
}

type Act = (fn: () => Promise<unknown>, after?: () => Promise<void>) => Promise<void>
type Api = NonNullable<ReturnType<typeof useSharedApi>['api']>

function AddRow({ label, placeholder, onAdd, children }: { label: string; placeholder: string; onAdd: (title: string) => Promise<void>; children?: React.ReactNode }) {
  const [title, setTitle] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    await onAdd(title)
    setTitle('')
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-3">
      <Field label={label} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={placeholder} maxLength={200} />
      {children}
      <LumeButton type="submit" className="w-full" disabled={!title.trim()}>Adicionar</LumeButton>
    </form>
  )
}

function ListItems({ items, nameOf, act, api, spaceId }: { items: SharedItem[]; nameOf: (u: string) => string; act: Act; api: Api; spaceId: string }) {
  const open = items.filter((i) => !i.done)
  const done = items.filter((i) => i.done)
  const row = (i: SharedItem) => (
    <li key={i.id} className="flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-line bg-surface px-3 py-2">
      <button type="button" role="checkbox" aria-checked={i.done} aria-label={i.title} onClick={() => void act(() => api.setDone(i.id, !i.done))}
        className={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${i.done ? 'border-accent bg-accent text-white' : 'border-line-strong'}`}>
        {i.done ? <Check className="size-4" aria-hidden /> : null}
      </button>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-lume-body ${i.done ? 'text-fg-3 line-through' : ''}`}>{i.title}</span>
        <span className="block text-[0.7rem] text-fg-3">por {nameOf(i.created_by)}</span>
      </span>
      <button type="button" aria-label={`Apagar ${i.title}`} onClick={() => void act(() => api.removeItem(i.id))} className="grid size-9 place-items-center rounded-full text-fg-3 hover:bg-surface-2 hover:text-fg"><X className="size-4" aria-hidden /></button>
    </li>
  )
  return (
    <section className="space-y-4">
      <AddRow label="Novo item" placeholder="Ex.: Arroz" onAdd={(title) => act(() => api.addItem(spaceId, { title }))} />
      {open.length ? <ul className="space-y-2">{open.map(row)}</ul> : <p className="text-lume-body text-fg-3">Tudo feito por aqui.</p>}
      {done.length ? (
        <>
          <SectionTitle>Feitos</SectionTitle>
          <ul className="space-y-2">{done.map(row)}</ul>
        </>
      ) : null}
    </section>
  )
}

function GoalItems({ space, items, nameOf, act, api }: { space: SharedSpace; items: SharedItem[]; nameOf: (u: string) => string; act: Act; api: Api }) {
  const [amount, setAmount] = useState('')
  const saved = goalSaved(items)
  const pct = space.target_cents ? Math.min(100, Math.floor((saved * 100) / space.target_cents)) : null
  const cents = parseMoneyInput(amount)
  return (
    <section className="space-y-4">
      <LumeSurface radius="lg" className="space-y-3 p-5">
        <p className="text-lume-aux text-fg-3">Guardado juntos</p>
        <p className="text-lume-title font-semibold">{formatCents(saved)}</p>
        {space.target_cents ? (
          <>
            <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct ?? 0} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso da meta">
              <div className="lume-grad-button h-full rounded-full" style={{ width: `${pct}%` }} />
            </div>
            <p className="text-lume-aux text-fg-2">{pct}% de {formatCents(space.target_cents)}{space.deadline ? ` · até ${br(space.deadline)}` : ''}</p>
          </>
        ) : null}
      </LumeSurface>
      <AddRow
        label="Quem guardou e quanto"
        placeholder="Ex.: Guardei do 13º"
        onAdd={async (title) => {
          if (!cents || cents <= 0) return
          await act(() => api.addItem(space.id, { title, amount_cents: cents }))
          setAmount('')
        }}>
        <Field label="Valor (R$)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
      </AddRow>
      {items.length ? (
        <ul className="space-y-2">
          {[...items].reverse().map((i) => (
            <li key={i.id} className="flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lume-body">{i.title}</span>
                <span className="block text-[0.7rem] text-fg-3">{nameOf(i.created_by)} · {br(i.created_at.slice(0, 10))}</span>
              </span>
              <span className="text-lume-body font-semibold">{i.amount_cents ? formatCents(i.amount_cents) : ''}</span>
              <button type="button" aria-label={`Apagar ${i.title}`} onClick={() => void act(() => api.removeItem(i.id))} className="grid size-9 place-items-center rounded-full text-fg-3 hover:bg-surface-2 hover:text-fg"><X className="size-4" aria-hidden /></button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function AgendaItems({ items, nameOf, act, api, spaceId }: { items: SharedItem[]; nameOf: (u: string) => string; act: Act; api: Api; spaceId: string }) {
  const [onDate, setOnDate] = useState('')
  const [atTime, setAtTime] = useState('')
  const ordered = agendaOrder(items)
  return (
    <section className="space-y-4">
      <AddRow
        label="Novo compromisso"
        placeholder="Ex.: Faxina, conta de luz"
        onAdd={async (title) => {
          await act(() => api.addItem(spaceId, { title, on_date: onDate || null, at_time: atTime || null }))
          setAtTime('')
        }}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Dia" type="date" value={onDate} onChange={(e) => setOnDate(e.target.value)} />
          <Field label="Horário" type="time" value={atTime} onChange={(e) => setAtTime(e.target.value)} />
        </div>
      </AddRow>
      {ordered.length ? (
        <ul className="space-y-2">
          {ordered.map((i) => (
            <li key={i.id} className="flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-line bg-surface px-3 py-2">
              <button type="button" role="checkbox" aria-checked={i.done} aria-label={i.title} onClick={() => void act(() => api.setDone(i.id, !i.done))}
                className={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${i.done ? 'border-accent bg-accent text-white' : 'border-line-strong'}`}>
                {i.done ? <Check className="size-4" aria-hidden /> : null}
              </button>
              <span className="w-14 shrink-0 text-lume-aux font-medium text-accent-2">{i.on_date ? br(i.on_date) : '—'}{i.at_time ? <span className="block text-fg-3">{i.at_time}</span> : null}</span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-lume-body ${i.done ? 'text-fg-3 line-through' : ''}`}>{i.title}</span>
                <span className="block text-[0.7rem] text-fg-3">por {nameOf(i.created_by)}</span>
              </span>
              <button type="button" aria-label={`Apagar ${i.title}`} onClick={() => void act(() => api.removeItem(i.id))} className="grid size-9 place-items-center rounded-full text-fg-3 hover:bg-surface-2 hover:text-fg"><X className="size-4" aria-hidden /></button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-lume-body text-fg-3">Nada marcado ainda.</p>
      )}
    </section>
  )
}

function InviteForm({ space, onEmail }: { space: SharedSpace; onEmail: (email: string) => Promise<void> }) {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const link = inviteLink(space)
  const message = `Vamos dividir "${space.name}" no LUME? Toque para participar: ${link}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!isEmail(email)) return
    await onEmail(email)
    setSent(email.trim().toLowerCase())
    setEmail('')
  }

  return (
    <div className="space-y-5 pb-2">
      <div className="space-y-2">
        <p className="text-lume-body font-medium">Pelo WhatsApp</p>
        <p className="text-lume-aux text-fg-3">Quem abrir o link e entrar no LUME passa a participar.</p>
        <div className="grid grid-cols-2 gap-2">
          <LumeButton onClick={() => void shareText(message, space.name)}><MessageCircle className="size-4" aria-hidden /> Enviar link</LumeButton>
          <LumeButton variant="secondary" onClick={() => void copy()}><Link2 className="size-4" aria-hidden /> {copied ? 'Copiado' : 'Copiar link'}</LumeButton>
        </div>
      </div>
      <form onSubmit={(e) => void submit(e)} className="space-y-3 border-t border-line pt-5">
        <Field label="Por e-mail (conta do LUME)" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@email.com" autoComplete="off" hint="O convite aparece em Compartilhados para essa pessoa." />
        {sent ? <p role="status" className="text-lume-aux text-success">Convite enviado para {sent}.</p> : null}
        <LumeButton type="submit" variant="secondary" className="w-full" disabled={!isEmail(email)}>Convidar</LumeButton>
      </form>
    </div>
  )
}
