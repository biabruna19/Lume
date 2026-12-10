import { CalendarHeart, ChevronRight, ListChecks, Plus, Target, Users, type LucideIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { EmptyState } from '@/components/ui/empty-state'
import { Field } from '@/components/ui/field'
import { BackLink, PageHeader, SectionTitle } from '@/components/ui/page-header'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { parseMoneyInput } from '@/features/finance/money-input'
import { KIND_LABEL, type SharedKind } from '@/features/shared/shared-api'
import { useRemote, useSharedApi } from '@/features/shared/use-shared'

const KIND_ICON: Record<SharedKind, LucideIcon> = { list: ListChecks, goal: Target, agenda: CalendarHeart }
const KIND_HINT: Record<SharedKind, string> = { list: 'Mercado, casa, viagem', goal: 'Juntar dinheiro junto', agenda: 'Compromissos da casa' }

/** Compartilhados: listas, metas e agenda divididas com outras pessoas do LUME. */
export function SharedPage() {
  const { api, userId } = useSharedApi()
  const navigate = useNavigate()
  const spaces = useRemote(api ? 'spaces' : null, () => api!.spaces())
  const invites = useRemote(api ? 'invites' : null, () => api!.myInvites())
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!api) {
    return (
      <div className="space-y-6">
        <BackLink to="/perfil" label="Perfil" />
        <PageHeader title="Compartilhados" />
        <EmptyState icon={Users} title="Precisa de conta" description="Para dividir listas, metas e agenda com outra pessoa, entre na sua conta." />
      </div>
    )
  }

  const answer = async (id: string, ok: boolean) => {
    setBusy(true)
    try {
      const sid = await api.answer(id, ok)
      await Promise.all([invites.reload(), spaces.reload()])
      if (ok && sid) navigate(`/compartilhados/${sid}`)
    } catch (e) {
      invites.setError(e instanceof Error ? e.message : 'Não foi possível responder.')
    } finally {
      setBusy(false)
    }
  }

  const list = spaces.data ?? []
  return (
    <div className="space-y-6">
      <BackLink to="/perfil" label="Perfil" />
      <PageHeader
        title="Compartilhados"
        subtitle="Divida com quem mora ou planeja com você"
        action={
          <button type="button" onClick={() => setCreating(true)} aria-label="Novo compartilhado" className="lume-grad-button grid size-11 shrink-0 place-items-center rounded-full text-white shadow-[var(--lume-shadow-glow)] transition active:scale-95">
            <Plus className="size-5" aria-hidden />
          </button>
        }
      />

      {invites.data?.length ? (
        <section className="space-y-3">
          <SectionTitle>Convites para você</SectionTitle>
          {invites.data.map((i) => {
            const Icon = KIND_ICON[i.kind]
            return (
              <LumeSurface key={i.invite_id} radius="lg" className="space-y-3 p-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent-2"><Icon className="size-5" aria-hidden /></span>
                  <div className="min-w-0">
                    <p className="truncate text-lume-card font-medium">{i.name}</p>
                    <p className="text-lume-aux text-fg-3">{KIND_LABEL[i.kind]}{i.invited_by_name ? ` · de ${i.invited_by_name}` : ''}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <LumeButton variant="secondary" disabled={busy} onClick={() => void answer(i.invite_id, false)}>Recusar</LumeButton>
                  <LumeButton disabled={busy} onClick={() => void answer(i.invite_id, true)}>Participar</LumeButton>
                </div>
              </LumeSurface>
            )
          })}
        </section>
      ) : null}

      {spaces.error || invites.error ? <p role="alert" className="text-lume-aux text-danger">{spaces.error ?? invites.error}</p> : null}

      {list.length ? (
        <ul className="space-y-2">
          {list.map((s) => {
            const Icon = KIND_ICON[s.kind]
            return (
              <li key={s.id}>
                <Link to={`/compartilhados/${s.id}`} className="flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 py-3 transition hover:border-line-strong">
                  <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent-2"><Icon className="size-5" aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-lume-card font-medium">{s.name}</span>
                    <span className="block text-lume-aux text-fg-3">{KIND_LABEL[s.kind]}{s.owner_id === userId ? '' : ' · compartilhado com você'}</span>
                  </span>
                  <ChevronRight className="size-4 text-fg-3" aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
      ) : spaces.data ? (
        <EmptyState icon={Users} title="Nada compartilhado ainda" description="Crie uma lista, uma meta ou a agenda da casa e chame alguém pelo WhatsApp ou e-mail." />
      ) : null}

      <Sheet open={creating} onClose={() => setCreating(false)} title="Novo compartilhado">
        {creating ? (
          <CreateForm
            onCreate={async (input) => {
              const id = await api.create(userId!, input)
              setCreating(false)
              navigate(`/compartilhados/${id}`)
            }}
          />
        ) : null}
      </Sheet>
    </div>
  )
}

function CreateForm({ onCreate }: { onCreate: (input: { kind: SharedKind; name: string; target_cents: number | null; deadline: string | null }) => Promise<void> }) {
  const [kind, setKind] = useState<SharedKind>('list')
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [deadline, setDeadline] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const cents = parseMoneyInput(target)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    try {
      await onCreate({ kind, name, target_cents: kind === 'goal' && cents && cents > 0 ? cents : null, deadline: kind === 'goal' && deadline ? deadline : null })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4 pb-2">
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tipo">
        {(['list', 'goal', 'agenda'] as const).map((k) => {
          const Icon = KIND_ICON[k]
          return (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
              className={`flex flex-col items-center gap-1 rounded-[var(--lume-radius-md)] border px-2 py-3 text-lume-aux font-medium transition ${kind === k ? 'border-accent bg-accent-soft text-fg' : 'border-line text-fg-2 hover:bg-surface-2'}`}>
              <Icon className="size-5" aria-hidden />
              {KIND_LABEL[k]}
            </button>
          )
        })}
      </div>
      <p className="text-lume-aux text-fg-3">{KIND_HINT[kind]}</p>
      <Field label="Nome" value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'list' ? 'Ex.: Mercado da casa' : kind === 'goal' ? 'Ex.: Viagem juntos' : 'Ex.: Casa'} maxLength={60} required />
      {kind === 'goal' ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Valor (R$)" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="0,00" />
          <Field label="Prazo" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </div>
      ) : null}
      {error ? <p role="alert" className="text-lume-aux text-danger">{error}</p> : null}
      <LumeButton type="submit" className="w-full" disabled={busy || !name.trim()}>Criar</LumeButton>
    </form>
  )
}
