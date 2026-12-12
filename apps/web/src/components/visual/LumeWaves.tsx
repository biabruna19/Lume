import { useId } from 'react'

/**
 * Ondas do LUME: camadas sobrepostas que deslizam de lado, cada uma no seu ritmo.
 *
 * Uma mesma curva (duas ondas e meia, mais larga que a tela) é repetida em
 * camadas, cada uma um pouco mais baixa e mais escura que a anterior. A última
 * se emenda no fundo da faixa. As cores vêm do tema (--lume-purple, --lume-violet,
 * --lume-magenta, --accent), então a onda acompanha a cor escolhida.
 * O movimento é só CSS (translate), leve para o celular; com "reduzir movimento"
 * fica parado (animations.css).
 */

type Layer = { y: number; color: string; /** Fio fino de luz na crista (opcional). */ line?: string; dur: number; delay: number }
type Scene = { layers: Layer[]; /** Cor do fundo abaixo da última camada (ausente = sem fundo). */ base?: string }

const DEEP = 'color-mix(in oklab, var(--accent) 22%, var(--lume-black-deep))'

const hero: Scene = {
  layers: [
    { y: 0, color: 'color-mix(in oklab, var(--lume-magenta) 16%, transparent)', line: 'color-mix(in oklab, var(--lume-magenta) 55%, transparent)', dur: 16, delay: -2 },
    { y: 3, color: 'color-mix(in oklab, var(--lume-violet) 20%, transparent)', line: 'color-mix(in oklab, var(--lume-violet-light) 45%, transparent)', dur: 22, delay: -3 },
    { y: 5, color: 'color-mix(in oklab, var(--lume-purple) 28%, transparent)', dur: 28, delay: -4 },
    { y: 7, color: DEEP, dur: 38, delay: -5 },
  ],
  base: `linear-gradient(${DEEP}, var(--lume-black-deep))`,
}

/* Rodapé das telas internas: fica no fim da página (não acompanha a rolagem). */
const FOOT = 'color-mix(in oklab, var(--accent) 16%, var(--lume-black-deep))'
const ambient: Scene = {
  layers: [
    { y: 0, color: 'color-mix(in oklab, var(--lume-magenta) 12%, transparent)', line: 'color-mix(in oklab, var(--lume-magenta) 45%, transparent)', dur: 18, delay: -2 },
    { y: 3, color: 'color-mix(in oklab, var(--lume-violet) 16%, transparent)', line: 'color-mix(in oklab, var(--lume-violet-light) 35%, transparent)', dur: 24, delay: -3 },
    { y: 5, color: 'color-mix(in oklab, var(--lume-purple) 22%, transparent)', dur: 30, delay: -4 },
    { y: 7, color: FOOT, dur: 40, delay: -5 },
  ],
  base: `linear-gradient(${FOOT}, var(--lume-black-deep))`,
}

const lumeScenes = { portrait: hero, landscape: hero, ambient }
export type LumeWaveScene = keyof typeof lumeScenes

/**
 * `className` posiciona a faixa inteira (onda + fundo); `waveClass` define a altura da onda.
 * `still`: desenha parada.
 */
export function LumeWaves({ scene, className = '', waveClass = 'h-[90px]', still = false }: { scene: LumeWaveScene; className?: string; waveClass?: string; still?: boolean }) {
  const s = lumeScenes[scene]
  const id = `lw${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <div aria-hidden className={`pointer-events-none flex flex-col ${className}`}>
      <svg viewBox="0 24 150 28" preserveAspectRatio="none" className={`block w-full shrink-0 ${waveClass}`}>
        <defs>
          <path id={id} d="M-160 44c30 0 58-18 88-18s58 18 88 18 58-18 88-18 58 18 88 18v44h-352z" />
        </defs>
        <g>
          {s.layers.map((l, i) => (
            <use key={i} href={`#${id}`} x={48} y={l.y} stroke={l.line ?? 'none'} strokeWidth={l.line ? 1 : 0} vectorEffect="non-scaling-stroke" style={{ fill: l.color, animation: still ? undefined : `lume-wave-slide ${l.dur}s cubic-bezier(.55,.5,.45,.5) ${l.delay}s infinite` }} />
          ))}
        </g>
      </svg>
      {s.base ? <div className="-mt-px flex-1" style={{ background: s.base }} /> : null}
    </div>
  )
}
