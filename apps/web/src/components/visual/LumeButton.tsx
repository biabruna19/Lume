import type { ButtonHTMLAttributes } from 'react'

/** Botões da identidade: principal em gradiente (roxo → magenta → coral) e link "Entrar". */
export function LumeButton({ variant = 'primary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'hero' | 'secondary' | 'link' | 'heroLink' }) {
  const base = 'inline-flex items-center justify-center gap-2 font-medium transition duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40'
  const looks = {
    primary: 'lume-grad-button lume-sheen min-h-12 rounded-full px-7 text-[0.98rem] text-white shadow-[var(--lume-shadow-glow)] hover:brightness-110',
    hero: 'lume-grad-button lume-sheen h-[3.85rem] rounded-full px-8 text-[1.2rem] text-white shadow-[0_10px_28px_-14px_var(--lume-purple)] hover:brightness-110',
    secondary: 'min-h-11 rounded-full border border-[var(--lume-border-strong)] bg-[var(--lume-surface)] px-5 text-lume-body text-white hover:bg-[var(--lume-graphite)]',
    link: 'min-h-11 px-4 text-[0.95rem] text-[var(--lume-violet-light)] hover:text-white',
    heroLink: 'min-h-11 px-4 text-[1.15rem] text-[var(--lume-link)] hover:text-white',
  }
  return <button type="button" className={`${base} ${looks[variant]} ${className}`} {...rest} />
}
