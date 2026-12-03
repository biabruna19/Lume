import { useId } from 'react'

/**
 * Símbolo do LUME: estrela de quatro pontas cortada na diagonal.
 * Metade superior-esquerda laranja→rosa, metade inferior-direita roxa (cores fixas da marca).
 */
export function LumeMark({ size = 64, className }: { size?: number; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const star = 'M54 2 Q57 43 98 48 Q57 55 46 98 Q43 57 2 52 Q43 45 54 2 Z'
  const gap = 5
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="LUME" className={className}>
      <defs>
        <linearGradient id={`w${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF8A4C" />
          <stop offset="1" stopColor="#F2557A" />
        </linearGradient>
        <linearGradient id={`c${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#C084FC" />
          <stop offset="1" stopColor="#6D28D9" />
        </linearGradient>
        <clipPath id={`a${uid}`}>
          <polygon points={`0,0 ${100 - gap},0 0,${100 - gap}`} />
        </clipPath>
        <clipPath id={`b${uid}`}>
          <polygon points={`100,100 100,${gap} ${gap},100`} />
        </clipPath>
      </defs>
      <path d={star} fill={`url(#w${uid})`} clipPath={`url(#a${uid})`} />
      <path d={star} fill={`url(#c${uid})`} clipPath={`url(#b${uid})`} />
    </svg>
  )
}
