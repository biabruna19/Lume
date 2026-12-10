import type { SupabaseClient } from '@supabase/supabase-js'

import { formatCents } from '@/lib/money'

/**
 * Compartilhados: uma lista, uma meta ou a agenda da casa dividida com outras
 * pessoas do LUME. Fica só no servidor (precisa de internet): cada participante
 * vê e altera os mesmos itens. As regras de quem vê o quê estão no banco (RLS).
 */
export type SharedKind = 'list' | 'goal' | 'agenda'
export type SharedSpace = { id: string; owner_id: string; kind: SharedKind; name: string; target_cents: number | null; deadline: string | null; invite_code: string; created_at: string }
export type SharedMember = { space_id: string; user_id: string; display_name: string }
export type SharedItem = { id: string; space_id: string; created_by: string; title: string; done: boolean; amount_cents: number | null; on_date: string | null; at_time: string | null; created_at: string }
export type SharedInvite = { id: string; space_id: string; email: string }
export type MyInvite = { invite_id: string; space_id: string; kind: SharedKind; name: string; invited_by_name: string }
export type Preview = { space_id: string; kind: SharedKind; name: string; owner_name: string; already_member: boolean }

export const KIND_LABEL: Record<SharedKind, string> = { list: 'Lista', goal: 'Meta', agenda: 'Agenda da casa' }
export const SHARED_LIMITS = { name: 60, title: 200, cents: 100_000_000_000 }

const fail = (error: { message: string } | null) => {
  if (!error) return
  if (/limite/.test(error.message)) throw new Error('Chegou no limite deste compartilhado.')
  throw new Error('Não foi possível falar com o servidor. Confira a internet.')
}
const SPACE = 'id, owner_id, kind, name, target_cents, deadline, invite_code, created_at'
const ITEM = 'id, space_id, created_by, title, done, amount_cents, on_date, at_time, created_at'

export function sharedApi(sb: SupabaseClient) {
  return {
    async spaces(): Promise<SharedSpace[]> {
      const { data, error } = await sb.from('shared_spaces').select(SPACE).order('created_at', { ascending: false })
      fail(error)
      return (data ?? []) as SharedSpace[]
    },
    async space(id: string): Promise<SharedSpace | null> {
      const { data, error } = await sb.from('shared_spaces').select(SPACE).eq('id', id).maybeSingle()
      fail(error)
      return data as SharedSpace | null
    },
    async create(ownerId: string, s: { kind: SharedKind; name: string; target_cents?: number | null; deadline?: string | null }): Promise<string> {
      const id = crypto.randomUUID()
      const { error } = await sb.from('shared_spaces').insert({ id, owner_id: ownerId, kind: s.kind, name: s.name.trim(), target_cents: s.target_cents ?? null, deadline: s.deadline ?? null })
      fail(error)
      return id
    },
    async rename(id: string, name: string) {
      fail((await sb.from('shared_spaces').update({ name: name.trim() }).eq('id', id)).error)
    },
    async remove(id: string) {
      fail((await sb.from('shared_spaces').delete().eq('id', id)).error)
    },
    async members(spaceId: string): Promise<SharedMember[]> {
      const { data, error } = await sb.from('shared_members').select('space_id, user_id, display_name').eq('space_id', spaceId).order('joined_at')
      fail(error)
      return (data ?? []) as SharedMember[]
    },
    /** Sair (a própria pessoa) ou o dono remover alguém. */
    async removeMember(spaceId: string, userId: string) {
      fail((await sb.from('shared_members').delete().eq('space_id', spaceId).eq('user_id', userId)).error)
    },
    async items(spaceId: string): Promise<SharedItem[]> {
      const { data, error } = await sb.from('shared_items').select(ITEM).eq('space_id', spaceId).order('created_at').limit(1000)
      fail(error)
      return (data ?? []) as SharedItem[]
    },
    async addItem(spaceId: string, it: { title: string; amount_cents?: number | null; on_date?: string | null; at_time?: string | null }) {
      fail((await sb.from('shared_items').insert({ space_id: spaceId, title: it.title.trim(), amount_cents: it.amount_cents ?? null, on_date: it.on_date ?? null, at_time: it.at_time ?? null })).error)
    },
    async setDone(id: string, done: boolean) {
      fail((await sb.from('shared_items').update({ done }).eq('id', id)).error)
    },
    async removeItem(id: string) {
      fail((await sb.from('shared_items').delete().eq('id', id)).error)
    },
    async invites(spaceId: string): Promise<SharedInvite[]> {
      const { data, error } = await sb.from('shared_invites').select('id, space_id, email').eq('space_id', spaceId)
      fail(error)
      return (data ?? []) as SharedInvite[]
    },
    async inviteEmail(spaceId: string, email: string) {
      const { error } = await sb.from('shared_invites').insert({ space_id: spaceId, email: email.trim().toLowerCase() })
      if (error?.code === '23505') return // já convidado
      fail(error)
    },
    async cancelInvite(id: string) {
      fail((await sb.from('shared_invites').delete().eq('id', id)).error)
    },
    async myInvites(): Promise<MyInvite[]> {
      const { data, error } = await sb.rpc('shared_my_invites')
      fail(error)
      return (data ?? []) as MyInvite[]
    },
    async answer(inviteId: string, ok: boolean): Promise<string | null> {
      const { data, error } = await sb.rpc('shared_answer_invite', { invite: inviteId, ok })
      fail(error)
      return (data as string | null) ?? null
    },
    async preview(code: string): Promise<Preview | null> {
      const { data, error } = await sb.rpc('shared_preview', { code })
      fail(error)
      return ((data as Preview[] | null) ?? [])[0] ?? null
    },
    async join(code: string): Promise<string | null> {
      const { data, error } = await sb.rpc('shared_join', { code })
      fail(error)
      return (data as string | null) ?? null
    },
  }
}
export type SharedApi = ReturnType<typeof sharedApi>

export const inviteLink = (s: Pick<SharedSpace, 'invite_code'>, origin = window.location.origin) => `${origin}/convite/${s.invite_code}`

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) && v.trim().length <= 254

const br = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

/** Resumo em texto para mandar no WhatsApp (para quem não usa o LUME). */
export function summaryText(space: SharedSpace, items: SharedItem[]): string {
  const lines = [`*${space.name}*`]
  if (space.kind === 'list') {
    const open = items.filter((i) => !i.done)
    const done = items.filter((i) => i.done)
    lines.push(...open.map((i) => `☐ ${i.title}`), ...done.map((i) => `☑ ${i.title}`))
    if (!items.length) lines.push('(lista vazia)')
  } else if (space.kind === 'goal') {
    const saved = goalSaved(items)
    lines.push(space.target_cents ? `Guardado: ${formatCents(saved)} de ${formatCents(space.target_cents)}` : `Guardado: ${formatCents(saved)}`)
    if (space.deadline) lines.push(`Prazo: ${br(space.deadline)}`)
  } else {
    const next = agendaOrder(items).filter((i) => !i.done)
    lines.push(...next.map((i) => `${i.on_date ? br(i.on_date) : 'Sem data'}${i.at_time ? ` ${i.at_time}` : ''} · ${i.title}`))
    if (!next.length) lines.push('(nada marcado)')
  }
  lines.push('', 'Enviado pelo LUME')
  return lines.join('\n')
}

export const goalSaved = (items: SharedItem[]) => items.reduce((s, i) => s + (i.amount_cents ?? 0), 0)
export const agendaOrder = (items: SharedItem[]) =>
  [...items].sort((a, b) => (a.on_date ?? '9999').localeCompare(b.on_date ?? '9999') || (a.at_time ?? '99').localeCompare(b.at_time ?? '99'))
