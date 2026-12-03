import type { ButtonHTMLAttributes } from 'react'

/** Botões da identidade: principal em gradiente (roxo → magenta → coral) e link "Entrar". */
export function LumeButton({ variant = 'primary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'link' }) {
  const base = 'inline-flex items-center justify-center gap-2 font-medium transition duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40'
  const looks = {
    primary: 'lume-grad-button lume-sheen min-h-12 rounded-full px-7 text-[0.98rem] text-white shadow-[var(--lume-shadow-glow-strong)] hover:brightness-110',
    secondary: 'min-h-11 rounded-full border border-[var(--lume-border-strong)] bg-[var(--lume-surface)] px-5 text-lume-body text-white hover:bg-[var(--lume-graphite)]',
    link: 'min-h-11 px-4 text-[0.95rem] text-[var(--lume-violet-light)] hover:text-white',
  }
  return <button type="button" className={`${base} ${looks[variant]} ${className}`} {...rest} />
}
