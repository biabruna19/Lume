/**
 * Fios ondulados que deslizam em loop contínuo (SVG + CSS, sem JS por quadro).
 * Usado dentro de cartões em gradiente. Decorativo.
 */
const PERIOD = 400
const WIDTH = PERIOD * 2

function wavePath(i: number, height: number) {
  const amp = 10 + i * 3.2
  const mid = height * 0.55 + i * 4
  const phase = i * 0.55
  let d = ''
  for (let x = 0; x <= WIDTH; x += 8) {
    const y = mid + amp * Math.sin((2 * Math.PI * x) / PERIOD + phase)
    d += `${x === 0 ? 'M' : 'L'}${x} ${y.toFixed(1)} `
  }
  return d
}

export function FlowingLines({ lines = 7, height = 120, className = '' }: { lines?: number; height?: number; className?: string }) {
  const paths = Array.from({ length: lines }, (_, i) => wavePath(i, height))
  return (
    <div aria-hidden className={`pointer-events-none overflow-hidden ${className}`}>
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        preserveAspectRatio="none"
        className="h-full w-[200%]"
        style={{ animation: 'lume-slide 14s linear infinite' }}>
        {paths.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="white" strokeWidth={1} vectorEffect="non-scaling-stroke" opacity={0.08 + (i / lines) * 0.22} />
        ))}
      </svg>
    </div>
  )
}
