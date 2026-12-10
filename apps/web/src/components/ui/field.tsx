import type { InputHTMLAttributes, SelectHTMLAttributes } from 'react'

/** Campo de formulário com rótulo e dica. */
export function Field({ label, hint, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className="block space-y-2.5">
      <span className="block text-lume-body font-medium">{label}</span>
      <input
        {...input}
        className="block min-h-12 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 text-base text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none"
      />
      {hint ? <span className="block text-lume-aux text-fg-3">{hint}</span> : null}
    </label>
  )
}

/** Lista de opções com o mesmo visual do Field. */
export function SelectField({ label, hint, children, ...select }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string }) {
  return (
    <label className="block space-y-2.5">
      <span className="block text-lume-body font-medium">{label}</span>
      <select
        {...select}
        className="block min-h-12 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 text-base text-fg [color-scheme:dark] in-data-[mode=light]:[color-scheme:light] focus:border-accent focus:outline-none">
        {children}
      </select>
      {hint ? <span className="block text-lume-aux text-fg-3">{hint}</span> : null}
    </label>
  )
}
