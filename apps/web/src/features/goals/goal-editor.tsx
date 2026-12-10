import { ChevronDown, Trash2 } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'

import { Field, SelectField } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'
import { centsToInput, parseMoneyInput } from '@/features/finance/money-input'
import { ColorPicker } from '@/features/planner/color-picker'
import { addMonthsClamped, dayOf } from '@/features/planner/days'
import { listColorValue } from '@/features/planner/task-style'
import type { ListColor } from '@/features/planner/tasks-store'

import { closeGoalEditor, useGoalEditorTarget } from './goal-editor-store'
import { goalIcon } from './goal-style'
import { GOAL_ICONS, GOAL_LIMITS, contributionsStore, goalsStore, projectsStore, useProjects, type Goal, type GoalIcon, type GoalInput, type GoalKind, type Project, type ProjectInput } from './goals-store'

/** Editor de meta e de projeto (um para o app inteiro, montado no AppShell). */
export function GoalEditorHost() {
  const target = useGoalEditorTarget()
  const goal = target?.type === 'goal' && 'id' in target ? goalsStore.get(target.id) : undefined
  const project = target?.type === 'project' && 'id' in target ? projectsStore.get(target.id) : undefined
  const open = !!target && (!('id' in target) || !!goal || !!project)
  const title = target?.type === 'project' ? (project ? 'Editar projeto' : 'Novo projeto') : goal ? 'Editar meta' : 'Nova meta'
  return (
    <Sheet open={open} onClose={closeGoalEditor} title={title}>
      {open && target?.type === 'goal' ? <GoalForm key={goal?.id ?? 'new'} goal={goal} draft={'draft' in target ? target.draft : {}} onDone={closeGoalEditor} /> : null}
      {open && target?.type === 'project' ? <ProjectForm key={project?.id ?? 'new'} project={project} draft={'draft' in target ? target.draft : {}} onDone={closeGoalEditor} /> : null}
    </Sheet>
  )
}

const textareaClass = 'block w-full resize-y rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 py-3 text-base text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none'

function TextArea({ label, value, onChange, max, placeholder, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; max: number; placeholder?: string; rows?: number }) {
  return (
    <label className="block space-y-2.5">
      <span className="block text-lume-body font-medium">{label}</span>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} maxLength={max} rows={rows} placeholder={placeholder} className={textareaClass} />
    </label>
  )
}

function More({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="inline-flex min-h-10 items-center gap-1 text-lume-body font-medium text-accent-2 hover:text-fg">
        <ChevronDown className={`size-4 transition ${open ? 'rotate-180' : ''}`} aria-hidden /> Mais detalhes
      </button>
      {open ? <div className="mt-2 space-y-4">{children}</div> : null}
    </div>
  )
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-lume-body font-medium">{label}</legend>
      <div className="grid grid-cols-2 gap-1.5">
        {options.map(([v, l]) => (
          <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={value === v}
            className={`min-h-11 rounded-[var(--lume-radius-sm)] text-lume-body font-medium transition ${value === v ? 'bg-accent text-on-accent' : 'border border-line bg-surface-2 text-fg-2 hover:text-fg'}`}>
            {l}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** Prazos rápidos a partir de hoje. */
function DeadlineChips({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [today] = useState(() => dayOf(new Date()))
  const chips: [string, string][] = [['Em 3 meses', addMonthsClamped(today, 3)], ['Em 6 meses', addMonthsClamped(today, 6)], ['Em 1 ano', addMonthsClamped(today, 12)], ['Sem prazo', '']]
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Prazos rápidos">
      {chips.map(([label, v]) => (
        <button key={label} type="button" onClick={() => onChange(v)} aria-pressed={value === v}
          className={`min-h-9 rounded-full px-3 text-lume-aux font-medium transition ${value === v ? 'bg-accent text-on-accent' : 'border border-line bg-surface-2 text-fg-2 hover:text-fg'}`}>
          {label}
        </button>
      ))}
    </div>
  )
}

/** Valor opcional: '' = sem valor; texto inválido = erro. */
const money = (raw: string) => (raw.trim() ? parseMoneyInput(raw) : null)

function GoalForm({ goal, draft, onDone }: { goal?: Goal; draft: Partial<GoalInput>; onDone: () => void }) {
  const navigate = useNavigate()
  const projects = useProjects()
  const init = goal ?? draft
  const [name, setName] = useState(init.name ?? '')
  const [kind, setKind] = useState<GoalKind>(init.kind ?? 'financial')
  const [icon, setIcon] = useState<GoalIcon>(init.icon ?? 'other')
  const [amount, setAmount] = useState(() => {
    const c = init.kind === 'personal' ? init.budgetCents : init.targetCents
    return c ? centsToInput(c) : ''
  })
  const [targetOn, setTargetOn] = useState(init.targetOn ?? '')
  const [description, setDescription] = useState(init.description ?? '')
  const [projectId, setProjectId] = useState(init.projectId ?? '')
  const [color, setColor] = useState<ListColor>(init.color ?? 'violeta')
  const [notes, setNotes] = useState(init.notes ?? '')
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const hasContributions = !!goal && contributionsStore.list().some((c) => c.goalId === goal.id)

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Dê um nome à meta.')
    const cents = money(amount)
    if (cents === null && amount.trim()) return setError('Valor inválido. Use, por exemplo, 5.000,00.')
    if (kind === 'financial' && !cents) return setError('Informe quanto quer juntar.')
    const data = {
      name, kind, icon, color, description, notes,
      targetCents: kind === 'financial' ? cents : null,
      budgetCents: kind === 'personal' ? cents || null : null,
      targetOn: targetOn || null,
      projectId: projectId || null,
    }
    try {
      if (goal) goalsStore.update(goal.id, data)
      else {
        const g = goalsStore.add({ ...data, steps: draft.steps ?? [] })
        navigate(`/metas/${g.id}`)
      }
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Confira os campos.')
    }
  }

  // o tipo sugere o ícone enquanto ele ainda não foi escolhido
  const pickIcon = (i: GoalIcon) => {
    setIcon(i)
    if (!goal && i === 'emergency') setKind('financial')
  }

  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <Field label="Meta" value={name} maxLength={GOAL_LIMITS.name} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="Ex.: Viagem para o Chile" autoFocus={!goal} required />

      <Segmented label="Tipo" value={kind} onChange={(k) => { setKind(k); setError('') }}
        options={hasContributions ? [['financial', 'Financeira']] : [['financial', 'Financeira'], ['personal', 'Pessoal']]} />

      <fieldset>
        <legend className="mb-2.5 text-lume-body font-medium">Categoria</legend>
        <div className="grid grid-cols-4 gap-1.5">
          {GOAL_ICONS.map((i) => {
            const { icon: Icon, label } = goalIcon[i]
            const on = icon === i
            return (
              <button key={i} type="button" onClick={() => pickIcon(i)} aria-pressed={on}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[var(--lume-radius-sm)] px-1 text-[0.6875rem] font-medium leading-tight transition ${on ? 'bg-accent text-on-accent' : 'border border-line bg-surface-2 text-fg-2 hover:text-fg'}`}>
                <Icon className="size-4" style={on ? undefined : { color: listColorValue[color] }} aria-hidden />
                {label}
              </button>
            )
          })}
        </div>
      </fieldset>

      <Field label={kind === 'financial' ? 'Quanto quer juntar' : 'Orçamento (opcional)'} inputMode="decimal" value={amount}
        onChange={(e) => { setAmount(e.target.value); setError('') }} placeholder="0,00"
        hint={kind === 'financial' ? 'Você registra os aportes depois, na página da meta.' : 'Quanto você estima gastar, se fizer sentido.'} />

      <div className="space-y-2">
        <Field label="Prazo" type="date" value={targetOn} onChange={(e) => setTargetOn(e.target.value)} />
        <DeadlineChips value={targetOn} onChange={setTargetOn} />
      </div>

      <More>
        <TextArea label="Descrição" value={description} onChange={setDescription} max={GOAL_LIMITS.description} rows={2} placeholder="Por que esta meta importa?" />
        {projects.length ? (
          <SelectField label="Projeto" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">Nenhum</option>
            {projects.filter((p) => !p.archivedAt || p.id === projectId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </SelectField>
        ) : null}
        <ColorPicker value={color} onChange={setColor} />
        <TextArea label="Observações" value={notes} onChange={setNotes} max={GOAL_LIMITS.notes} />
      </More>

      {error ? <p role="alert" className="text-lume-body text-[var(--lume-danger)]">{error}</p> : null}
      <LumeButton type="submit" className="w-full">{goal ? 'Salvar' : 'Criar meta'}</LumeButton>
      {goal ? (
        <LumeButton type="button" variant="link" className="mx-auto flex !text-[var(--lume-danger)]"
          onClick={() => {
            if (!confirm) return setConfirm(true)
            goalsStore.remove(goal.id)
            onDone()
            navigate('/metas', { replace: true })
          }}>
          <Trash2 className="size-4" aria-hidden /> {confirm ? `Confirmar: apagar a meta${hasContributions ? ' e os aportes' : ''}` : 'Excluir meta'}
        </LumeButton>
      ) : null}
    </form>
  )
}

function ProjectForm({ project, draft, onDone }: { project?: Project; draft: Partial<ProjectInput>; onDone: () => void }) {
  const navigate = useNavigate()
  const init = project ?? draft
  const [name, setName] = useState(init.name ?? '')
  const [startsOn, setStartsOn] = useState(init.startsOn ?? '')
  const [endsOn, setEndsOn] = useState(init.endsOn ?? '')
  const [budget, setBudget] = useState(init.budgetCents ? centsToInput(init.budgetCents) : '')
  const [description, setDescription] = useState(init.description ?? '')
  const [color, setColor] = useState<ListColor>(init.color ?? 'azul')
  const [notes, setNotes] = useState(init.notes ?? '')
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Dê um nome ao projeto.')
    const cents = money(budget)
    if (cents === null && budget.trim()) return setError('Orçamento inválido. Use, por exemplo, 2.500,00.')
    const data = { name, description, color, notes, budgetCents: cents || null, startsOn: startsOn || null, endsOn: endsOn || null }
    try {
      if (project) projectsStore.update(project.id, data)
      else navigate(`/metas/projetos/${projectsStore.add(data).id}`)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Confira os campos.')
    }
  }

  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <Field label="Projeto" value={name} maxLength={GOAL_LIMITS.name} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="Ex.: Reforma do quarto" autoFocus={!project} required />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Início (opcional)" type="date" value={startsOn} onChange={(e) => { setStartsOn(e.target.value); setError('') }} />
        <Field label="Entrega (opcional)" type="date" value={endsOn} min={startsOn || undefined} onChange={(e) => { setEndsOn(e.target.value); setError('') }} />
      </div>
      <Field label="Orçamento (opcional)" inputMode="decimal" value={budget} onChange={(e) => { setBudget(e.target.value); setError('') }} placeholder="0,00" />
      <More>
        <TextArea label="Descrição" value={description} onChange={setDescription} max={GOAL_LIMITS.description} rows={2} placeholder="O que é o projeto e onde quer chegar" />
        <ColorPicker value={color} onChange={setColor} />
        <TextArea label="Observações" value={notes} onChange={setNotes} max={GOAL_LIMITS.notes} />
      </More>
      <p className="text-lume-aux text-fg-3">As tarefas (com subtarefas) você adiciona na página do projeto.</p>

      {error ? <p role="alert" className="text-lume-body text-[var(--lume-danger)]">{error}</p> : null}
      <LumeButton type="submit" className="w-full">{project ? 'Salvar' : 'Criar projeto'}</LumeButton>
      {project ? (
        <LumeButton type="button" variant="link" className="mx-auto flex !text-[var(--lume-danger)]"
          onClick={() => {
            if (!confirm) return setConfirm(true)
            projectsStore.remove(project.id)
            onDone()
            navigate('/metas?ver=projetos', { replace: true })
          }}>
          <Trash2 className="size-4" aria-hidden /> {confirm ? 'Confirmar: as tarefas continuam em Organizar' : 'Excluir projeto'}
        </LumeButton>
      ) : null}
    </form>
  )
}
