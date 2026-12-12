import { useEffect, useId, useRef } from 'react'

import wavePortrait from '@/assets/lume-wave-portrait.webp'

/**
 * Ondas luminosas do LUME, em SVG.
 *
 * Cada camada é uma superfície de "tecido": curva Bézier suave (Catmull-Rom →
 * Bézier cúbica) com gradiente próprio, máscara de transparência, desfoque e
 * uma borda iluminada (rim light) com brilho difuso. As curvas respiram devagar
 * (morph SMIL entre poses com a mesma estrutura) e as camadas se deslocam em
 * profundidades diferentes com o ponteiro (variáveis --lume-px/--lume-py
 * definidas pelo LumeBackground). Com prefers-reduced-motion tudo fica parado.
 */

type Pt = readonly [number, number]
type Stop = readonly [offset: number, color: string, opacity?: number]

type Layer = {
  /** Pontos da borda superior da superfície. */
  top: Pt[]
  /** Deslocamento vertical de cada ponto na pose alternativa (respiração). */
  sway: number[]
  /** Fechamento do preenchimento (ex.: "L400,420 L0,420 Z"). */
  close: string
  /** Gradiente do preenchimento, na direção `fillDir` (espaço do viewBox). */
  fill?: Stop[]
  fillDir?: readonly [number, number, number, number]
  /** Máscara de transparência (branco = visível), mesma direção de `fadeDir`. */
  fade?: Stop[]
  fadeDir?: readonly [number, number, number, number]
  fillOpacity?: number
  blur?: number
  /** Borda iluminada. */
  rim?: { stops: Stop[]; width: number; glow: number; glowOpacity: number; opacity?: number; sheen?: boolean }
  /** Profundidade do parallax, em unidades do viewBox. */
  depth: number
  dur: number
}

type Glow = { cx: number; cy: number; rx: number; ry: number; color: string; opacity: number; blur: number }

type Scene = {
  viewBox: string
  preserve: string
  layers: Layer[]
  glows: Glow[]
  floor?: { y: number; color: string; opacity: number }
  /** Textura de luz (raster) por baixo das camadas vetoriais, mesclada em "screen". */
  texture?: string
  /** Respiração lenta do conjunto inteiro (textura + bordas juntas, sempre alinhadas). */
  breathe?: boolean
}

const P = 'var(--lume-purple)'
const V = 'var(--lume-violet)'
const VL = 'var(--lume-violet-light)'
const M = 'var(--lume-magenta)'
const C = 'var(--lume-coral)'
// tons escuros tirados do tema, para a onda acompanhar a cor escolhida
const DEEP = 'color-mix(in oklab, var(--accent) 35%, #000)'
const NIGHT = '#0b0614'

/* Celular / retrato — opção híbrida: a luz difusa, a névoa e o granulado vêm de
   uma textura extraída da própria prancha (src/assets/lume-wave-portrait.webp,
   gerada por scripts/build-wave-texture.py, sem botões nem moldura); a borda
   nítida, o brilho e o reflexo que percorre a borda são vetoriais, desenhados
   exatamente sobre a curva medida nessa textura. A caixa é a metade de baixo
   da tela (viewBox 400×420). */
const RIM_LEFT = '#5a3a90'
const RIM_MID = '#7a3fc0'
const RIM_PINK = '#c652dc'
const RIM_ROSE = '#e16a96'
const RIM_CORAL = '#e8807c'
const portrait: Scene = {
  viewBox: '0 0 400 420',
  preserve: 'none',
  texture: wavePortrait,
  breathe: true,
  glows: [],
  layers: [
    {
      top: [[0, 187], [25, 172.3], [50, 162.4], [75, 157.5], [100, 157.5], [125, 160.8], [150, 167.3], [175, 170.6], [200, 170.6], [225, 167.3], [250, 157.5], [275, 144.4], [300, 129.6], [325, 116.5], [350, 106.6], [375, 101.7], [400, 98.4]],
      sway: Array(17).fill(0),
      close: '',
      rim: {
        stops: [[0, RIM_LEFT, 0.25], [0.25, RIM_MID, 0.6], [0.55, RIM_PINK, 0.85], [0.8, RIM_ROSE, 0.9], [1, RIM_CORAL, 0.95]],
        width: 1.1,
        glow: 3,
        glowOpacity: 0.45,
        sheen: true,
      },
      depth: 0,
      dur: 14,
    },
  ],
}

/* Computador / paisagem: a faixa desce pela lateral esquerda e corre pela base, como no fundo da prancha.
   O preto domina: a superfície é escura e só a borda (e a crista de baixo) brilha. */
const landscape: Scene = {
  viewBox: '0 0 1440 900',
  preserve: 'xMinYMid slice',
  glows: [
    { cx: 760, cy: 740, rx: 330, ry: 90, color: M, opacity: 0.2, blur: 60 },
    { cx: 1080, cy: 790, rx: 240, ry: 70, color: C, opacity: 0.16, blur: 60 },
    { cx: 120, cy: 300, rx: 120, ry: 240, color: P, opacity: 0.16, blur: 70 },
  ],
  layers: [
    // véu de trás, translúcido, um pouco para fora da faixa principal
    {
      top: [[380, -40], [275, 120], [250, 280], [300, 445], [470, 530], [760, 590], [1060, 625], [1300, 655], [1490, 665]],
      sway: [6, -10, 12, -8, 10, -9, 8, -10, 6],
      close: 'L1490,960 L-60,960 L-60,-40 Z',
      fill: [[0, P, 0.14], [0.6, V, 0.08], [1, M, 0.12]],
      fillDir: [0, 0, 1300, 900],
      blur: 2,
      rim: { stops: [[0, VL, 0.08], [0.5, V, 0.22], [1, M, 0.3]], width: 1, glow: 5, glowOpacity: 0.25 },
      depth: 8,
      dur: 20,
    },
    // superfície principal
    {
      top: [[230, -40], [140, 140], [100, 300], [128, 475], [240, 585], [470, 663], [760, 725], [1050, 752], [1300, 790], [1490, 802]],
      sway: [-8, 10, -12, 9, -10, 11, -9, 10, -8, 6],
      close: 'L1490,960 L-60,960 L-60,-40 Z',
      fill: [[0, DEEP, 0.75], [0.4, P, 0.5], [0.68, M, 0.55], [1, C, 0.7]],
      fillDir: [0, 0, 1300, 900],
      rim: {
        stops: [[0, VL, 0.25], [0.3, V, 0.7], [0.62, M, 0.95], [1, C, 1]],
        width: 1.8,
        glow: 10,
        glowOpacity: 0.6,
      },
      depth: 14,
      dur: 16,
    },
    // dobra escura interna: sobra só uma faixa luminosa junto à borda (efeito fita)
    {
      top: [[150, -40], [55, 140], [15, 300], [40, 495], [160, 630], [420, 735], [740, 815], [1060, 845], [1320, 880], [1490, 890]],
      sway: [6, -8, 9, -7, 8, -8, 7, -6, 5, 4],
      close: 'L1490,960 L-80,960 L-80,-40 Z',
      fill: [[0, NIGHT, 0.97], [1, NIGHT, 0.92]],
      fillDir: [0, 0, 1300, 900],
      blur: 34,
      depth: 18,
      dur: 18,
    },
    // fio de luz interno, bem sutil (segunda dobra do tecido)
    {
      top: [[120, -40], [30, 150], [-5, 320], [30, 525], [170, 655], [430, 760], [760, 815], [1100, 880], [1490, 915]],
      sway: [-5, 7, -8, 6, -7, 6, -5, 4, 3],
      close: '',
      blur: 1.5,
      rim: { stops: [[0, P, 0.1], [0.6, V, 0.28], [1, M, 0.35]], width: 1, glow: 4, glowOpacity: 0.25 },
      depth: 20,
      dur: 21,
    },
  ],
}

/* Ambiente: só uma dobra discreta na base e brilhos, para telas com conteúdo. */
const ambient: Scene = {
  viewBox: '0 0 400 300',
  preserve: 'none',
  floor: { y: 120, color: 'color-mix(in oklab, var(--accent) 16%, #000)', opacity: 0.6 },
  glows: [
    { cx: 380, cy: 150, rx: 140, ry: 60, color: M, opacity: 0.14, blur: 30 },
    { cx: 60, cy: 220, rx: 180, ry: 60, color: P, opacity: 0.18, blur: 30 },
  ],
  layers: [
    {
      top: [[-30, 170], [90, 176], [210, 168], [310, 146], [430, 128]],
      sway: [-5, 6, -6, 5, -4],
      close: 'L430,300 L-30,300 Z',
      fill: [[0, DEEP, 0.7], [0.6, P, 0.5], [1, M, 0.55]],
      fillDir: [0, 0, 400, 0],
      fade: [[0, '#fff', 0.6], [0.4, '#fff', 0.15], [1, '#fff', 0]],
      fadeDir: [0, 128, 0, 300],
      rim: { stops: [[0, VL, 0.15], [0.5, V, 0.55], [1, M, 0.7]], width: 1, glow: 5, glowOpacity: 0.5 },
      depth: 8,
      dur: 16,
    },
    {
      top: [[-30, 236], [110, 228], [230, 240], [330, 222], [430, 206]],
      sway: [4, -5, 5, -4, 4],
      close: 'L430,300 L-30,300 Z',
      fill: [[0, NIGHT, 0.85], [1, 'color-mix(in oklab, var(--accent) 18%, #000)', 0.8]],
      fillDir: [0, 0, 400, 0],
      rim: { stops: [[0, P, 0.1], [1, V, 0.3]], width: 0.8, glow: 3, glowOpacity: 0.25 },
      depth: 12,
      dur: 19,
    },
  ],
}

const lumeScenes = { portrait, landscape, ambient }
export type LumeWaveScene = keyof typeof lumeScenes

/** Curva suave pelos pontos (Catmull-Rom convertida em Bézier cúbicas). */
function curve(pts: Pt[]): string {
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`
  }
  return d
}

/** Poses da respiração: base → +sway → −0,7·sway → base. */
function poses(layer: Layer) {
  const at = (k: number) => layer.top.map(([x, y], i) => [x, y + layer.sway[i] * k] as Pt)
  return [at(0), at(1), at(-0.7), at(0)].map(curve)
}

function Stops({ stops }: { stops: Stop[] }) {
  return stops.map(([o, c, a = 1], i) => <stop key={i} offset={o} style={{ stopColor: c, stopOpacity: a }} />)
}

/** `still`: desenha a onda parada (sem respiração, brilho correndo nem parallax). */
export function LumeWaves({ scene, className = '', still = false }: { scene: LumeWaveScene; className?: string; still?: boolean }) {
  const s = lumeScenes[scene]
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const ref = useRef<SVGSVGElement>(null)

  // Respeita "reduzir movimento": congela o morph na pose inicial.
  useEffect(() => {
    const svg = ref.current
    // navegadores (ou ambientes de teste) sem animação SVG: nada a pausar
    if (!svg || typeof svg.pauseAnimations !== 'function') return
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => {
      if (mq.matches) {
        svg.pauseAnimations()
        svg.setCurrentTime(0)
      } else svg.unpauseAnimations()
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  const [, , vw, vh] = s.viewBox.split(' ').map(Number)
  const id = (k: string, i: number) => `${k}${i}${uid}`
  const spline = '0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1'

  return (
    <svg ref={ref} aria-hidden viewBox={s.viewBox} preserveAspectRatio={s.preserve} className={`pointer-events-none ${className}`}>
      <defs>
        {s.glows.map((g, i) => (
          <filter key={i} id={id('gb', i)} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={g.blur} />
          </filter>
        ))}
        {s.layers.map((l, i) => (
          <g key={i}>
            {l.fill ? (
              <linearGradient id={id('f', i)} gradientUnits="userSpaceOnUse" x1={l.fillDir![0]} y1={l.fillDir![1]} x2={l.fillDir![2]} y2={l.fillDir![3]}>
                <Stops stops={l.fill} />
              </linearGradient>
            ) : null}
            {l.fade ? (
              <>
                <linearGradient id={id('fd', i)} gradientUnits="userSpaceOnUse" x1={l.fadeDir![0]} y1={l.fadeDir![1]} x2={l.fadeDir![2]} y2={l.fadeDir![3]}>
                  <Stops stops={l.fade} />
                </linearGradient>
                <mask id={id('m', i)} maskUnits="userSpaceOnUse" x={-100} y={-100} width={vw + 200} height={vh + 200}>
                  <rect x={-100} y={-100} width={vw + 200} height={vh + 200} fill={`url(#${id('fd', i)})`} />
                </mask>
              </>
            ) : null}
            {l.rim ? (
              <linearGradient id={id('r', i)} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={vw} y2={scene === 'landscape' ? vh : 0}>
                <Stops stops={l.rim.stops} />
              </linearGradient>
            ) : null}
            {l.blur ? (
              <filter id={id('b', i)} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation={l.blur} />
              </filter>
            ) : null}
            {l.rim?.glow ? (
              <filter id={id('rg', i)} x="-20%" y="-50%" width="140%" height="200%">
                <feGaussianBlur stdDeviation={l.rim.glow} />
              </filter>
            ) : null}
          </g>
        ))}
        {s.floor ? (
          <linearGradient id={id('floor', 0)} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: s.floor.color, stopOpacity: 0 }} />
            <stop offset="1" style={{ stopColor: s.floor.color, stopOpacity: s.floor.opacity }} />
          </linearGradient>
        ) : null}
      </defs>

      <g
        style={still ? undefined : {
          transform: 'translate(calc(var(--lume-px, 0) * 8px), calc(var(--lume-py, 0) * 5px))',
          transition: 'transform 900ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}>
      <g className={s.breathe && !still ? 'lume-wave-breathe' : undefined}>
      {s.texture ? <image href={s.texture} x={0} y={0} width={vw} height={vh} preserveAspectRatio="none" style={{ mixBlendMode: 'screen' }} /> : null}
      {s.floor ? <rect x={0} y={s.floor.y} width={vw} height={vh - s.floor.y} fill={`url(#${id('floor', 0)})`} /> : null}

      {s.glows.map((g, i) => (
        <ellipse key={i} cx={g.cx} cy={g.cy} rx={g.rx} ry={g.ry} filter={`url(#${id('gb', i)})`} style={{ fill: g.color, opacity: g.opacity }} />
      ))}

      {s.layers.map((l, i) => {
        const [d0, ...rest] = poses(l)
        const values = [d0, ...rest].join(';')
        const tail = l.close ? ` ${l.close}` : ''
        const fillValues = [d0, ...rest].map((d) => d + tail).join(';')
        const anim = (v: string) => still ? null : (
          <animate attributeName="d" dur={`${l.dur}s`} repeatCount="indefinite" values={v} keyTimes="0;0.35;0.7;1" calcMode="spline" keySplines={spline} />
        )
        return (
          <g
            key={i}
            style={still ? undefined : {
              transform: `translate(calc(var(--lume-px, 0) * ${l.depth}px), calc(var(--lume-py, 0) * ${l.depth * 0.6}px))`,
              transition: 'transform 900ms cubic-bezier(0.2, 0.8, 0.2, 1)',
            }}>
            {l.fill ? (
              <path
                d={d0 + tail}
                fill={`url(#${id('f', i)})`}
                fillOpacity={l.fillOpacity ?? 1}
                mask={l.fade ? `url(#${id('m', i)})` : undefined}
                filter={l.blur ? `url(#${id('b', i)})` : undefined}>
                {anim(fillValues)}
              </path>
            ) : null}
            {l.rim ? (
              <>
                {l.rim.glow ? (
                  <path d={d0} fill="none" stroke={`url(#${id('r', i)})`} strokeWidth={l.rim.width * 4} strokeLinecap="round" opacity={l.rim.glowOpacity} filter={`url(#${id('rg', i)})`}>
                    {anim(values)}
                  </path>
                ) : null}
                <path
                  d={d0}
                  fill="none"
                  stroke={`url(#${id('r', i)})`}
                  strokeWidth={l.rim.width}
                  strokeLinecap="round"
                  vectorEffect={s.preserve === 'none' ? 'non-scaling-stroke' : undefined}
                  opacity={l.rim.opacity ?? 1}
                  filter={!l.fill && l.blur ? `url(#${id('b', i)})` : undefined}>
                  {anim(values)}
                </path>
                {l.rim.sheen && !still ? (
                  <path d={d0} fill="none" stroke="#fff5fb" strokeWidth={l.rim.width * 1.6} strokeLinecap="round" pathLength={1000}
                    strokeDasharray="90 1400" opacity={0.75} filter={`url(#${id('rg', i)})`}
                    vectorEffect={s.preserve === 'none' ? 'non-scaling-stroke' : undefined}>
                    <animate attributeName="stroke-dashoffset" values="1100;-500" dur="9s" repeatCount="indefinite" calcMode="spline" keyTimes="0;1" keySplines="0.45 0 0.55 1" />
                  </path>
                ) : null}
              </>
            ) : null}
          </g>
        )
      })}
      </g>
      </g>
    </svg>
  )
}
