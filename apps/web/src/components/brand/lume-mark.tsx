import { useId } from 'react'

/**
 * Símbolo do LUME: estrela de quatro pontas cheia e levemente inclinada,
 * partida por uma barra "/" (como na prancha). A metade de cima/esquerda vai de
 * rosa-pêssego → coral → rosa, a de baixo/direita é violeta. Cores fixas da marca.
 */

// Quatro pontas quase simétricas, laterais bem côncavas (como na prancha).
const STAR = 'M50 2 C53 35 63 46 97 50 C63 54 53 65 50 98 C47 65 37 54 3 50 C37 46 47 35 50 2 Z'
const TILT = 9 // inclinação da estrela, em graus
const CUT = 54 // inclinação da barra que divide o símbolo, em graus
const GAP = 6

// Polígonos de recorte de cada lado da barra, calculados uma vez.
const cut = (() => {
  const r = (CUT * Math.PI) / 180
  const d = [Math.cos(r), -Math.sin(r)] // direção da barra "/"
  const n = [-d[1], d[0]] // normal apontando para a direita/baixo
  const c = [50, 50]
  const side = (s: number) => {
    const o = (s * GAP) / 2
    const p = (k: number, m: number) =>
      `${(c[0] + n[0] * (o + m) + d[0] * k).toFixed(2)},${(c[1] + n[1] * (o + m) + d[1] * k).toFixed(2)}`
    return [p(-150, 0), p(150, 0), p(150, s * 150), p(-150, s * 150)].join(' ')
  }
  return { warm: side(-1), cool: side(1) }
})()

export function LumeMark({ size = 64, className }: { size?: number; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="LUME" className={className}>
      <defs>
        <linearGradient id={`w${uid}`} x1="0.3" y1="0" x2="0.5" y2="0.7">
          <stop offset="0" stopColor="#F9B8AC" />
          <stop offset="0.5" stopColor="#F38C98" />
          <stop offset="1" stopColor="#E4587F" />
        </linearGradient>
        <linearGradient id={`c${uid}`} x1="0.5" y1="0.35" x2="0.6" y2="1">
          <stop offset="0" stopColor="#B64DF2" />
          <stop offset="0.5" stopColor="#9A2FEA" />
          <stop offset="1" stopColor="#7420D6" />
        </linearGradient>
        <clipPath id={`a${uid}`}>
          <polygon points={cut.warm} />
        </clipPath>
        <clipPath id={`b${uid}`}>
          <polygon points={cut.cool} />
        </clipPath>
      </defs>
      <g clipPath={`url(#a${uid})`}>
        <path d={STAR} transform={`rotate(${TILT} 50 50)`} fill={`url(#w${uid})`} />
      </g>
      <g clipPath={`url(#b${uid})`}>
        <path d={STAR} transform={`rotate(${TILT} 50 50)`} fill={`url(#c${uid})`} />
      </g>
    </svg>
  )
}
