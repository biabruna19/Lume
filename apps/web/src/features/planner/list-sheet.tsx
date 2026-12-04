import { Check, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Field } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'

import { listColorValue } from './task-style'
import { LIMITS, LIST_COLORS, listsStore, type ListColor, type TaskList } from './tasks-store'

/** Criar / editar / excluir lista personalizada. */
export function ListSheet({ target, onClose, onSaved }: { target: TaskList | 'new' | null; onClose: () => void; onSaved?: (id: string | null) => void }) {
  return (
    <Sheet open={!!target} onClose={onClose} title={target === 'new' ? 'Nova lista' : 'Editar lista'}>
      {target ? <ListForm list={target === 'new' ? undefined : target} onDone={(id) => { onSaved?.(id); onClose() }} /> : null}
    </Sheet>
  )
}

function ListForm({ list, onDone }: { list?: TaskList; onDone: (id: string | null) => void }) {
  const [name, setName] = useState(list?.name ?? '')
  const [color, setColor] = useState<ListColor>(list?.color ?? LIST_COLORS[listsStore.list().length % LIST_COLORS.length])
  const [error, setError] = useState('')
  const save = (e: FormEvent) => {
    e.preventDefault()
    try {
      if (list) {
        listsStore.update(list.id, { name, color })
        onDone(list.id)
      } else onDone(listsStore.add(name, color).id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
    }
  }
  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <Field label="Nome" value={name} maxLength={LIMITS.listName} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="Ex.: Casa, Trabalho, Faculdade" autoFocus required />
      <fieldset>
        <legend className="mb-2 text-lume-body font-medium">Cor</legend>
        <div className="flex flex-wrap gap-2.5">
          {LIST_COLORS.map((c) => (
            <button key={c} type="button" onClick={() => setColor(c)} aria-pressed={color === c} aria-label={c}
              className={`grid size-10 place-items-center rounded-full transition ${color === c ? 'ring-2 ring-fg ring-offset-2 ring-offset-surface' : ''}`}
              style={{ background: listColorValue[c] }}>
              {color === c ? <Check className="size-4 text-white" strokeWidth={3} aria-hidden /> : null}
            </button>
          ))}
        </div>
      </fieldset>
      {error ? <p role="alert" className="text-lume-body text-[var(--lume-danger)]">{error}</p> : null}
      <LumeButton type="submit" className="w-full">{list ? 'Salvar' : 'Criar lista'}</LumeButton>
      {list ? (
        <div className="text-center">
          <LumeButton type="button" variant="link" className="!text-[var(--lume-danger)]" onClick={() => { listsStore.remove(list.id); onDone(null) }}>
            <Trash2 className="size-4" aria-hidden /> Excluir lista
          </LumeButton>
          <p className="text-lume-aux text-fg-3">As tarefas da lista não são apagadas: ficam sem lista.</p>
        </div>
      ) : null}
    </form>
  )
}
