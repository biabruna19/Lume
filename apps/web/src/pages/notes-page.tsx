import { Pin, Plus, Search, StickyNote } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { openNote } from '@/features/planner/note-editor-store'
import { searchNotes, useNotes, type Note } from '@/features/planner/notes-store'
import { PlannerNav } from '@/features/planner/planner-nav'
import { listColorValue } from '@/features/planner/task-style'

const when = (iso: string) => {
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Notas rápidas: fixadas primeiro, busca sem acento. */
export function NotesPage() {
  const notes = useNotes()
  const [q, setQ] = useState('')
  const shown = searchNotes(notes, q)
  return (
    <div className="space-y-5 lg:max-w-4xl">
      <div className="space-y-2">
        <PageHeader title="Planner" />
        <PlannerNav />
      </div>
      <div className="flex items-center gap-2">
        {notes.length ? (
          <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-surface px-4 focus-within:border-accent">
            <Search className="size-4 shrink-0 text-fg-3" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nas notas" aria-label="Buscar nas notas" type="search"
              className="min-w-0 flex-1 bg-transparent text-base text-fg placeholder:text-fg-3 focus:outline-none" />
          </label>
        ) : <p className="flex-1 text-lume-body text-fg-2">Ideias, listas e lembretes em texto.</p>}
        <button type="button" onClick={() => openNote('new')} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-accent px-4 text-lume-body font-medium text-on-accent">
          <Plus className="size-4" aria-hidden /> Nota
        </button>
      </div>
      {!notes.length ? <EmptyState icon={StickyNote} title="Nenhuma nota ainda" description="Também dá para criar pelo botão + em qualquer tela." /> : null}
      {notes.length && !shown.length ? <p className="text-lume-body text-fg-3">Nada encontrado para "{q}".</p> : null}
      <ul className="gap-3 space-y-3 sm:columns-2 lg:columns-3">
        {shown.map((n) => <li key={n.id} className="break-inside-avoid"><NoteCard note={n} /></li>)}
      </ul>
    </div>
  )
}

function NoteCard({ note }: { note: Note }) {
  const color = note.color ? listColorValue[note.color] : null
  return (
    <button type="button" onClick={() => openNote(note.id)}
      className="block w-full rounded-[var(--lume-radius-md)] border border-line bg-surface p-4 text-left transition hover:border-line-strong"
      style={color ? { borderColor: `color-mix(in oklab, ${color} 45%, transparent)`, background: `color-mix(in oklab, ${color} 8%, var(--surface))` } : undefined}>
      <span className="flex items-start gap-2">
        {note.title ? <span className="min-w-0 flex-1 text-lume-card font-semibold">{note.title}</span> : <span className="flex-1" />}
        {note.pinned ? <Pin className="size-4 shrink-0 text-accent-2" aria-label="Fixada" /> : null}
      </span>
      {note.body ? <span className="mt-1 line-clamp-6 block whitespace-pre-line text-lume-body text-fg-2">{note.body}</span> : null}
      <span className="mt-2 block text-lume-aux text-fg-3">{when(note.updatedAt)}</span>
    </button>
  )
}
