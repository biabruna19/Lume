import { useId } from 'react'

/**
 * Símbolo do LUME: estrela de quatro pontas, alongada e levemente inclinada,
 * partida por uma barra "/" (como na prancha). A metade de cima/esquerda vai de
 * pêssego → coral → rosa, a de baixo/direita de lilás → roxo. Cores fixas da marca.
 */

// Pontas verticais mais longas que as horizontais; laterais côncavas.
const STAR = 'M50 0 C52.5 31 58 44 86 50 C58 56 52.5 69 50 100 C47.5 69 42 56 14 50 C42 44 47.5 31 50 0 Z'
const TILT = 14 // inclinação da estrela, em graus
const CUT = 62 // inclinação da barra que divide o símbolo, em graus
const GAP = 5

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
          <stop offset="0" stopColor="#FFC29A" />
          <stop offset="0.5" stopColor="#FF8A6B" />
          <stop offset="1" stopColor="#F2557A" />
        </linearGradient>
        <linearGradient id={`c${uid}`} x1="0.5" y1="0.35" x2="0.6" y2="1">
          <stop offset="0" stopColor="#D58BFF" />
          <stop offset="0.5" stopColor="#9B4DFF" />
          <stop offset="1" stopColor="#6425D9" />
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
