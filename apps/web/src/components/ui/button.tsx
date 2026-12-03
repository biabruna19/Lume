import type { ButtonHTMLAttributes } from 'react'

import { LumeButton } from '@/components/visual/LumeButton'

/** Botão de largura total (formulários). Visual da identidade: LumeButton. */
export function Button({ variant = 'primary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' }) {
  return <LumeButton variant={variant === 'primary' ? 'primary' : 'secondary'} className={`w-full ${className}`} {...rest} />
}
