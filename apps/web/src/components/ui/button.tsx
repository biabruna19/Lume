import type { ButtonHTMLAttributes } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' }

/**
 * Botão em pílula. "primary": gradiente do tema com halo e um brilho que
 * atravessa de tempos em tempos (como o "Começar" da prancha).
 */
export function Button({ variant = 'primary', className = '', ...rest }: Props) {
  const base =
    'inline-flex min-h-13 w-full items-center justify-center rounded-full px-6 text-[1.05rem] font-semibold transition duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none'
  const look =
    variant === 'primary'
      ? 'shine bg-accent-gradient text-on-accent glow-accent hover:brightness-110'
      : 'text-accent hover:bg-accent-soft'
  return <button type="button" className={`${base} ${look} ${className}`} {...rest} />
}
