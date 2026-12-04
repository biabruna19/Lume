import { Pin, PinOff, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'

import { ColorPicker } from './color-picker'
import { closeNote, useNoteTarget } from './note-editor-store'
import { NOTE_LIMITS, notesStore, type Note } from './notes-store'
import type { ListColor } from './tasks-store'

export function NoteEditorHost() {
  const t = useNoteTarget()
  const note = t && t !== 'new' ? notesStore.get(t) : undefined
  const open = t === 'new' || !!note
  return (
    <Sheet open={open} onClose={() => closeNote()} title={note ? 'Nota' : 'Nova nota'}>
      {open ? <NoteForm key={note?.id ?? 'new'} note={note} onDone={() => closeNote()} /> : null}
    </Sheet>
  )
}

function NoteForm({ note, onDone }: { note?: Note; onDone: () => void }) {
  const [title, setTitle] = useState(note?.title ?? '')
  const [body, setBody] = useState(note?.body ?? '')
  const [pinned, setPinned] = useState(note?.pinned ?? false)
  const [color, setColor] = useState<ListColor | null>(note?.color ?? null)
  const [error, setError] = useState('')
  const save = (e: FormEvent) => {
    e.preventDefault()
    try {
      if (note) notesStore.update(note.id, { title, body, pinned, color })
      else notesStore.add({ title, body, pinned, color })
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
    }
  }
  return (
    <form onSubmit={save} className="space-y-3 pb-2">
      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={NOTE_LIMITS.title} placeholder="Título (opcional)" aria-label="Título"
        className="block w-full bg-transparent text-lume-section font-semibold text-fg placeholder:text-fg-3 focus:outline-none" />
      <textarea value={body} onChange={(e) => { setBody(e.target.value); setError('') }} maxLength={NOTE_LIMITS.body} rows={8} placeholder="Escreva aqui…" aria-label="Texto da nota" autoFocus={!note}
        className="block w-full resize-y rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 py-3 text-base text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none" />
      <div className="flex items-center justify-between gap-3">
        <ColorPicker value={color} onChange={(c) => setColor(c === color ? null : c)} label="Cor (opcional)" />
      </div>
      <button type="button" onClick={() => setPinned(!pinned)} aria-pressed={pinned}
        className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-lume-aux font-medium ${pinned ? 'bg-accent text-on-accent' : 'border border-line bg-surface-2 text-fg-2'}`}>
        {pinned ? <PinOff className="size-4" aria-hidden /> : <Pin className="size-4" aria-hidden />} {pinned ? 'Fixada no topo' : 'Fixar no topo'}
      </button>
      {error ? <p role="alert" className="text-lume-body text-[var(--lume-danger)]">{error}</p> : null}
      <LumeButton type="submit" className="w-full">{note ? 'Salvar' : 'Criar nota'}</LumeButton>
      {note ? (
        <LumeButton type="button" variant="link" className="mx-auto flex !text-[var(--lume-danger)]" onClick={() => { notesStore.remove(note.id); onDone() }}>
          <Trash2 className="size-4" aria-hidden /> Excluir nota
        </LumeButton>
      ) : null}
    </form>
  )
}
