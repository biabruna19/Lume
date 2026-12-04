import { useSyncExternalStore } from 'react'

import { localCollection, newId } from './local-collection'
import { LIST_COLORS, type ListColor } from './tasks-store'

/** Notas rápidas: texto livre, fixar no topo e cor. */
export type Note = {
  id: string
  title: string
  body: string
  pinned: boolean
  color: ListColor | null
  createdAt: string
  updatedAt: string
  synced?: boolean
}

export const NOTE_LIMITS = { title: 120, body: 10000 }
const isIso = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))

function sanitize(raw: unknown): Note[] {
  return Array.isArray(raw)
    ? raw.filter(
        (n): n is Note =>
          !!n && typeof n.id === 'string' && typeof n.title === 'string' && n.title.length <= NOTE_LIMITS.title &&
          typeof n.body === 'string' && n.body.length <= NOTE_LIMITS.body && (n.title.trim() || n.body.trim()).length > 0 &&
          typeof n.pinned === 'boolean' && (n.color === null || LIST_COLORS.includes(n.color)) && isIso(n.createdAt) && isIso(n.updatedAt),
      )
    : []
}

/** Fixadas primeiro; depois as editadas por último. */
const order = (a: Note, b: Note) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)
const notes = localCollection<Note>('lume.notes.v1', sanitize, order)

export type NoteInput = { title?: string; body?: string; pinned?: boolean; color?: ListColor | null }

function build(n: Note): Note {
  const out = { ...n, title: n.title.trim().slice(0, NOTE_LIMITS.title), body: n.body.replace(/\s+$/, '').slice(0, NOTE_LIMITS.body) }
  if (!sanitize([out]).length) throw new TypeError('Escreva alguma coisa na nota.')
  return out
}

export const notesStore = {
  list: notes.list,
  get: notes.get,
  add(input: NoteInput, now = new Date()): Note {
    const stamp = now.toISOString()
    const n = build({ id: newId(), title: '', body: '', pinned: false, color: null, ...input, createdAt: stamp, updatedAt: stamp })
    notes.patch([n])
    return n
  },
  update(id: string, input: NoteInput, now = new Date()) {
    const n = notes.get(id)
    if (n) notes.patch([build({ ...n, ...input, updatedAt: now.toISOString() })])
  },
  togglePin(id: string) {
    const n = notes.get(id)
    if (n) notes.patch([{ ...n, pinned: !n.pinned }])
  },
  remove(id: string) {
    notes.remove([id])
  },
  pending: notes.pending,
  pendingDeletes: notes.pendingDeletes,
  markDeletesSent: notes.markDeletesSent,
  replaceFromServer: notes.replaceFromServer,
  subscribe: notes.subscribe,
  clear: notes.clear,
  reset: notes.reset,
}

/** Busca sem acento e sem diferenciar maiúsculas. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const searchNotes = (list: Note[], q: string) => {
  const k = fold(q.trim())
  return k ? list.filter((n) => fold(`${n.title}\n${n.body}`).includes(k)) : list
}

export const useNotes = () => useSyncExternalStore(notes.subscribe, notes.list, notes.list)
