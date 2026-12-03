import { LumeSurface } from '@/components/visual/LumeSurface'

/** Cartão padrão do app (alias de LumeSurface "plain"). */
export function Card({ className = '', ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <LumeSurface className={`p-4 ${className}`} {...rest} />
}
