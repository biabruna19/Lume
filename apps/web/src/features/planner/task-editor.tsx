import { Plus, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Field, SelectField } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'

import { isActive } from '@/features/goals/goal-math'
import { useGoals, useProjects } from '@/features/goals/goals-store'

import { addDays, dayOf, weekday } from './days'
import { newId } from './local-collection'
import { describeRecurrence, everyDay, parseRRule, toRRule } from './recurrence'
import { repeatOf, ruleFor, type Repeat } from './repeat-options'
import { priorityLabel } from './task-style'
import { closeTaskEditor, useTaskEditorTarget } from './task-editor-store'
import { LIMITS, tasksStore, useTaskLists, type Priority, type Subtask, type Task, type TaskInput } from './tasks-store'

/** Um editor de tarefa para o app inteiro (montado no AppShell). */
export function TaskEditorHost() {
  const target = useTaskEditorTarget()
  const task = target && 'id' in target ? tasksStore.get(target.id) : undefined
  const open = !!target && (!('id' in target) || !!task)
  return (
    <Sheet open={open} onClose={closeTaskEditor} title={task ? 'Editar tarefa' : 'Nova tarefa'}>
      {open ? <TaskForm key={task?.id ?? 'new'} task={task} draft={target && 'draft' in target ? target.draft : {}} onDone={closeTaskEditor} /> : null}
    </Sheet>
  )
}

function TaskForm({ task, draft, onDone }: { task?: Task; draft: Partial<TaskInput>; onDone: () => void }) {
  const lists = useTaskLists()
  const [today] = useState(() => dayOf(new Date()))
  const init = task ?? draft
  const [title, setTitle] = useState(init.title ?? '')
  const [dueOn, setDueOn] = useState<string>(init.dueOn ?? '')
  const [dueTime, setDueTime] = useState<string>(init.dueTime ?? '')
  const [priority, setPriority] = useState<Priority>(init.priority ?? 0)
  const [listId, setListId] = useState(init.listId ?? '')
  const [projectId, setProjectId] = useState(init.projectId ?? '')
  const [goalId, setGoalId] = useState(init.goalId ?? '')
  const projects = useProjects().filter((p) => isActive(p) || p.id === projectId)
  const goals = useGoals().filter((g) => isActive(g) || g.id === goalId)
  const [repeat, setRepeat] = useState<Repeat>(repeatOf(init.recurrence ?? null))
  const [subtasks, setSubtasks] = useState<Subtask[]>(init.subtasks ?? [])
  const [newSub, setNewSub] = useState('')
  const [notes, setNotes] = useState(init.notes ?? '')
  const [error, setError] = useState('')

  const anchor = dueOn || today
  const custom = parseRRule(init.recurrence ?? null)
  const nextMonday = addDays(today, ((8 - weekday(today)) % 7) || 7)

  const addSub = () => {
    const t = newSub.trim()
    if (!t || subtasks.length >= LIMITS.subtasks) return
    setSubtasks([...subtasks, { id: newId(), title: t.slice(0, LIMITS.title), done: false }])
    setNewSub('')
  }

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return setError('Dê um nome à tarefa.')
    const recurrence = repeat === 'none' ? null : repeat === 'custom' ? (init.recurrence ?? null) : toRRule(ruleFor(repeat, anchor)!)
    const data = {
      title,
      notes,
      listId: listId || null,
      projectId: projectId || null,
      goalId: goalId || null,
      priority,
      dueOn: dueOn || null,
      dueTime: dueOn && dueTime ? dueTime : null,
      recurrence,
      subtasks: newSub.trim() ? [...subtasks, { id: newId(), title: newSub.trim(), done: false }] : subtasks,
    }
    try {
      if (task) tasksStore.update(task.id, data)
      else tasksStore.add(data)
      onDone()
    } catch {
      setError('Confira a data e o horário.')
    }
  }

  const chip = (label: string, value: string) => (
    <button key={label} type="button" onClick={() => setDueOn(value)} aria-pressed={dueOn === value}
      className={`min-h-9 rounded-full px-3 text-lume-aux font-medium transition ${dueOn === value ? 'bg-accent text-on-accent' : 'border border-line bg-surface-2 text-fg-2 hover:text-fg'}`}>
      {label}
    </button>
  )

  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <Field label="Tarefa" value={title} maxLength={LIMITS.title} onChange={(e) => { setTitle(e.target.value); setError('') }} placeholder="Ex.: Ligar para o banco" autoFocus={!task} required />

      <div className="space-y-2">
        <div className="grid grid-cols-[1.4fr_1fr] gap-3">
          <Field label="Data" type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
          <Field label="Horário" type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} disabled={!dueOn} hint={dueOn ? undefined : 'Escolha a data'} />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Datas rápidas">
          {chip('Hoje', today)}
          {chip('Amanhã', addDays(today, 1))}
          {chip('Próx. segunda', nextMonday)}
          {chip('Sem data', '')}
        </div>
      </div>

      <fieldset className="space-y-1.5">
        <legend className="mb-2.5 text-lume-body font-medium">Prioridade</legend>
        <div className="grid grid-cols-4 gap-1.5">
          {([0, 1, 2, 3] as Priority[]).map((p) => (
            <button key={p} type="button" onClick={() => setPriority(p)} aria-pressed={priority === p}
              className={`min-h-10 rounded-[var(--lume-radius-sm)] text-lume-aux font-medium transition ${priority === p ? (p === 3 ? 'bg-[var(--lume-coral)] text-white' : 'bg-accent text-on-accent') : 'border border-line bg-surface-2 text-fg-2 hover:text-fg'}`}>
              {p === 0 ? 'Nenhuma' : priorityLabel[p]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Repetir" value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
          <option value="none">Não repete</option>
          <option value="daily">Todo dia</option>
          <option value="weekdays">Dias úteis (seg–sex)</option>
          <option value="weekly">{everyDay(weekday(anchor))}</option>
          <option value="monthly">Todo mês, dia {Number(anchor.slice(8))}</option>
          <option value="yearly">Todo ano, {anchor.slice(8)}/{anchor.slice(5, 7)}</option>
          {custom && repeatOf(init.recurrence ?? null) === 'custom' ? <option value="custom">{describeRecurrence(custom, init.dueOn)}</option> : null}
        </SelectField>
        <SelectField label="Lista" value={listId} onChange={(e) => setListId(e.target.value)}>
          <option value="">Sem lista</option>
          {lists.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </SelectField>
      </div>
      {repeat !== 'none' && !dueOn ? <p className="-mt-2 text-lume-aux text-fg-3">Sem data, começa hoje.</p> : null}

      {projects.length || goals.length ? (
        <div className="grid grid-cols-2 gap-3">
          {projects.length ? (
            <SelectField label="Projeto" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">Nenhum</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </SelectField>
          ) : null}
          {goals.length ? (
            <SelectField label="Meta" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
              <option value="">Nenhuma</option>
              {goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </SelectField>
          ) : null}
        </div>
      ) : null}

      <fieldset className="space-y-2">
        <legend className="mb-2.5 text-lume-body font-medium">Subtarefas {subtasks.length ? <span className="font-normal text-fg-3">({subtasks.filter((s) => s.done).length}/{subtasks.length})</span> : null}</legend>
        {subtasks.length ? (
          <ul className="space-y-1">
            {subtasks.map((s) => (
              <li key={s.id} className="flex items-center gap-2.5 rounded-[var(--lume-radius-sm)] bg-surface-2 py-1 pl-3 pr-1">
                <input type="checkbox" checked={s.done} onChange={() => setSubtasks(subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))}
                  aria-label={s.title} className="size-[1.1rem] shrink-0 accent-[var(--accent)]" />
                <span className={`min-w-0 flex-1 truncate text-lume-body ${s.done ? 'text-fg-3 line-through' : ''}`}>{s.title}</span>
                <button type="button" onClick={() => setSubtasks(subtasks.filter((x) => x.id !== s.id))} aria-label={`Remover ${s.title}`}
                  className="grid size-9 shrink-0 place-items-center rounded-full text-fg-3 hover:text-fg">
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex gap-2">
          <input value={newSub} onChange={(e) => setNewSub(e.target.value)} maxLength={LIMITS.title}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSub() } }}
            placeholder="Adicionar subtarefa" aria-label="Nova subtarefa" enterKeyHint="done"
            className="min-h-11 min-w-0 flex-1 rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 text-base text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none" />
          <button type="button" onClick={addSub} disabled={!newSub.trim()} aria-label="Adicionar subtarefa"
            className="grid size-11 shrink-0 place-items-center rounded-[var(--lume-radius-md)] border border-line bg-surface-2 text-fg-2 hover:text-fg disabled:opacity-40">
            <Plus className="size-5" aria-hidden />
          </button>
        </div>
      </fieldset>

      <label className="block space-y-2.5">
        <span className="block text-lume-body font-medium">Observações</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={LIMITS.notes} rows={3} placeholder="Detalhes, links, endereço…"
          className="block w-full resize-y rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 py-3 text-base text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none" />
      </label>

      {error ? <p role="alert" className="text-lume-body text-[var(--lume-danger)]">{error}</p> : null}
      <LumeButton type="submit" className="w-full">{task ? 'Salvar' : 'Criar tarefa'}</LumeButton>
      {task ? (
        <LumeButton type="button" variant="link" className="mx-auto flex !text-[var(--lume-danger)]" onClick={() => { tasksStore.remove(task.id); onDone() }}>
          <Trash2 className="size-4" aria-hidden /> Excluir tarefa
        </LumeButton>
      ) : null}
    </form>
  )
}
