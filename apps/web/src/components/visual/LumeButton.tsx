import type { ButtonHTMLAttributes } from 'react'

/** Botões da identidade: principal em gradiente (roxo → magenta), secundário discreto e links. */
const looks = {
  primary: 'lume-grad-button lume-sheen min-h-12 rounded-full px-7 text-[0.98rem] text-white shadow-[var(--lume-shadow-glow)] hover:brightness-110',
  hero: 'lume-grad-button lume-sheen h-[3.85rem] rounded-full px-8 text-[1.2rem] text-white hover:brightness-110',
  secondary: 'min-h-11 rounded-full border border-line-strong bg-surface px-5 text-lume-body text-fg hover:bg-surface-2',
  link: 'min-h-11 px-4 text-[0.95rem] text-accent-2 hover:text-fg',
  heroLink: 'min-h-11 px-4 text-[1.15rem] text-[var(--lume-link)] hover:text-white',
} as const

export function LumeButton({ variant = 'primary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof looks }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 font-medium transition duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none ${looks[variant]} ${className}`}
      {...rest}
    />
  )
}
