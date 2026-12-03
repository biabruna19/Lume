import type { ButtonHTMLAttributes } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' }

/** Botão em pílula. "primary" usa o gradiente do tema, como o "Começar" da prancha. */
export function Button({ variant = 'primary', className = '', ...rest }: Props) {
  const base =
    'inline-flex min-h-12 w-full items-center justify-center rounded-full px-6 font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40'
  const look =
    variant === 'primary' ? 'bg-accent-gradient text-on-accent shadow-lg shadow-accent/25' : 'text-accent hover:bg-accent-soft'
  return <button type="button" className={`${base} ${look} ${className}`} {...rest} />
}
