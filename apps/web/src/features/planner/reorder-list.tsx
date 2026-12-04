import { GripVertical } from 'lucide-react'
import { useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'

/**
 * Lista que se reorganiza arrastando pela alça (toque ou mouse). No teclado,
 * a alça aceita ↑ e ↓. Sem dependências: só eventos de ponteiro e transform.
 */
export function ReorderList<T extends { id: string }>({ items, label, render, onMove }: {
  items: T[]
  /** Nome do item para a alça ("Mover Comprar pão"). */
  label: (item: T) => string
  render: (item: T, handle: ReactNode) => ReactNode
  onMove: (id: string, toIndex: number) => void
}) {
  const helpId = useId()
  const refs = useRef(new Map<string, HTMLLIElement>())
  const drag = useRef<{ id: string; from: number; startY: number; startScroll: number; rects: DOMRect[]; pointer: number } | null>(null)
  const [state, setState] = useState<{ id: string; dy: number; to: number; from: number; h: number } | null>(null)

  const start = (e: PointerEvent<HTMLButtonElement>, id: string, index: number) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const rects = items.map((it) => refs.current.get(it.id)!.getBoundingClientRect())
    drag.current = { id, from: index, startY: e.clientY, startScroll: window.scrollY, rects, pointer: e.pointerId }
    setState({ id, dy: 0, to: index, from: index, h: rects[index].height + 8 })
  }
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d || e.pointerId !== d.pointer) return
    // perto da borda (ou da barra inferior), a tela rola junto
    if (e.clientY < 90) window.scrollBy(0, -14)
    else if (e.clientY > window.innerHeight - 130) window.scrollBy(0, 14)
    const dy = e.clientY - d.startY + (window.scrollY - d.startScroll)
    const r = d.rects[d.from]
    const center = r.top + r.height / 2 + dy
    // nova posição = quantos outros itens ficaram acima do centro do arrastado
    const to = d.rects.filter((rect, i) => i !== d.from && rect.top + rect.height / 2 < center).length
    setState({ id: d.id, dy, to, from: d.from, h: r.height + 8 })
  }
  const end = () => {
    const d = drag.current
    drag.current = null
    if (d && state && state.to !== d.from) onMove(d.id, state.to)
    setState(null)
  }
  const key = (e: KeyboardEvent, id: string, index: number) => {
    if (e.key === 'ArrowUp' && index > 0) onMove(id, index - 1)
    else if (e.key === 'ArrowDown' && index < items.length - 1) onMove(id, index + 1)
    else return
    e.preventDefault()
    // mantém o foco na alça do item movido
    requestAnimationFrame(() => refs.current.get(id)?.querySelector<HTMLButtonElement>('[data-handle]')?.focus())
  }

  const shift = (i: number) => {
    if (!state) return 0
    const { from, to, h } = state
    if (i === from) return state.dy
    if (from < to && i > from && i <= to) return -h
    if (from > to && i < from && i >= to) return h
    return 0
  }

  return (
    <ul className="space-y-2">
      {items.map((item, i) => {
        const dragging = state?.id === item.id
        const handle = (
          <button type="button" data-handle aria-label={`Mover ${label(item)}`} aria-describedby={helpId}
            onPointerDown={(e) => start(e, item.id, i)} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
            onKeyDown={(e) => key(e, item.id, i)}
            className="-ml-2 grid h-10 w-7 shrink-0 cursor-grab touch-none place-items-center rounded-md text-fg-3 hover:text-fg-2 active:cursor-grabbing">
            <GripVertical className="size-4" aria-hidden />
          </button>
        )
        return (
          <li key={item.id} ref={(el) => { if (el) refs.current.set(item.id, el); else refs.current.delete(item.id) }}
            className={dragging ? 'relative z-10 [&>*]:shadow-[var(--lume-shadow-glow)]' : state ? 'transition-transform duration-150' : ''}
            style={{ transform: shift(i) ? `translateY(${shift(i)}px)` : undefined }}>
            {render(item, handle)}
          </li>
        )
      })}
      <li hidden id={helpId}>Arraste para reordenar, ou use as setas para cima e para baixo.</li>
    </ul>
  )
}
