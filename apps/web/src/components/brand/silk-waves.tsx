import { useEffect, useRef } from 'react'

/**
 * Fundo "seda" do LUME: feixes de linhas finas que ondulam e se torcem,
 * como na prancha de identidade. Desenhado em <canvas> (barato em celular):
 *
 * - cores lidas das variáveis do tema (--accent, --accent-3) → acompanham o tema;
 * - interativo: as linhas são atraídas pelo dedo/mouse e "vibram" ao toque;
 * - pausa quando a aba fica oculta; com "reduzir movimento" desenha um quadro estático.
 */

type Ribbon = {
  /** origem (fração da largura/altura) */
  x: number
  y: number
  /** inclinação em graus */
  angle: number
  /** comprimento, amplitude e abertura (fração da maior dimensão da tela) */
  length: number
  amp: number
  spread: number
  /** quantas ondas cabem no comprimento */
  waves: number
  /** velocidade (rad/s; negativo = sentido inverso) */
  speed: number
  lines: number
  alpha: number
  phase: number
  /** preenche a área abaixo da crista com um véu em gradiente (superfície de onda) */
  fill?: number
  /** mede o comprimento pela largura da tela (padrão: maior dimensão) */
  spanWidth?: boolean
}

const presets = {
  /** Abertura da prancha: superfície de onda na metade de baixo + onda mais fraca na base. */
  welcome: [
    // camada de trás: mais alta à esquerda, afunda no meio
    { x: -0.1, y: 0.655, angle: 2, length: 1.2, amp: 0.03, spread: 0.035, waves: 0.95, speed: -0.3, lines: 10, alpha: 0.12, phase: 1.0, fill: 0.85, spanWidth: true },
    // superfície da frente: roxo apagado à esquerda subindo para a crista coral-rosa à direita
    { x: -0.1, y: 0.78, angle: -11, length: 1.2, amp: 0.032, spread: 0.04, waves: 0.75, speed: 0.4, lines: 22, alpha: 0.16, phase: 3.4, fill: 1, spanWidth: true },
  ],
  /** Faixa descendo da esquerda + faixas na base. */
  hero: [
    { x: -0.12, y: 0.1, angle: 64, length: 1.3, amp: 0.06, spread: 0.1, waves: 1.05, speed: 0.35, lines: 26, alpha: 0.6, phase: 0 },
    { x: -0.1, y: 0.78, angle: -9, length: 1.35, amp: 0.055, spread: 0.085, waves: 1.3, speed: -0.28, lines: 24, alpha: 0.55, phase: 2.1 },
    { x: -0.1, y: 0.93, angle: -15, length: 1.45, amp: 0.035, spread: 0.06, waves: 0.8, speed: 0.2, lines: 14, alpha: 0.35, phase: 4.2 },
  ],
  /** Telas do app: um véu discreto no topo, atrás do cabeçalho. */
  ambient: [
    { x: -0.1, y: 0.42, angle: -7, length: 1.35, amp: 0.1, spread: 0.16, waves: 0.9, speed: 0.18, lines: 16, alpha: 0.4, phase: 1 },
  ],
} satisfies Record<string, Ribbon[]> as Record<string, Ribbon[]>

type Variant = 'welcome' | 'hero' | 'ambient'

type RGB = [number, number, number]

function parseColor(value: string, fallback: RGB): RGB {
  const hex = value.trim().replace('#', '')
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)]
  }
  return fallback
}

const rgba = ([r, g, b]: RGB, a: number) => `rgba(${r},${g},${b},${a})`
const mix = (a: RGB, b: RGB, t: number): RGB => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
]

export function SilkWaves({
  variant = 'hero',
  interactive = true,
  className = '',
}: {
  variant?: Variant
  interactive?: boolean
  className?: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const ribbons = presets[variant]
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const fpsCap = variant === 'ambient' ? 30 : 60
    const step = variant === 'ambient' ? 10 : 6

    // camada auxiliar para a superfície preenchida das ondas
    const layer = document.createElement('canvas')
    const layerCtx = ribbons.some((r) => r.fill) ? layer.getContext('2d') : null

    let width = 0
    let height = 0
    let colors = { a: [139, 92, 246] as RGB, b: [236, 72, 153] as RGB, dark: true }

    const readColors = () => {
      const css = getComputedStyle(document.documentElement)
      colors = {
        a: parseColor(css.getPropertyValue('--accent'), [139, 92, 246]),
        b: parseColor(css.getPropertyValue('--accent-3'), [236, 72, 153]),
        dark: document.documentElement.dataset.mode !== 'light',
      }
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      layer.width = canvas.width
      layer.height = canvas.height
    }

    // Ponteiro suavizado + "energia" do toque que decai.
    const pointer = { x: 0, y: 0, tx: 0, ty: 0, weight: 0, targetWeight: 0, energy: 0 }
    const toLocal = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      pointer.tx = e.clientX - rect.left
      pointer.ty = e.clientY - rect.top
      if (pointer.weight === 0) {
        pointer.x = pointer.tx
        pointer.y = pointer.ty
      }
      pointer.targetWeight = 1
    }
    const onMove = (e: PointerEvent) => toLocal(e)
    const onDown = (e: PointerEvent) => {
      toLocal(e)
      pointer.energy = 1
    }
    const onLeave = () => (pointer.targetWeight = 0)

    const draw = (time: number) => {
      const t = time / 1000
      const D = Math.max(width, height)
      ctx.clearRect(0, 0, width, height)
      ctx.globalCompositeOperation = colors.dark ? 'lighter' : 'source-over'
      const modeAlpha = colors.dark ? 1 : 0.55

      // suaviza ponteiro
      pointer.x += (pointer.tx - pointer.x) * 0.08
      pointer.y += (pointer.ty - pointer.y) * 0.08
      pointer.weight += (pointer.targetWeight - pointer.weight) * 0.05
      pointer.energy *= 0.96

      for (const r of ribbons) {
        const ox = r.x * width
        const oy = r.y * height
        const rad = (r.angle * Math.PI) / 180
        const cos = Math.cos(rad)
        const sin = Math.sin(rad)
        const L = r.length * (r.spanWidth ? width : D)
        const A = r.amp * D * (1 + pointer.energy * 0.6)
        const S = r.spread * D
        const ph = t * r.speed + r.phase

        // ponteiro no sistema local da faixa
        const dx = pointer.x - ox
        const dy = pointer.y - oy
        const plx = dx * cos + dy * sin
        const ply = -dx * sin + dy * cos
        const sigma = 0.14 * D
        const reach = Math.exp(-Math.abs(ply) / (0.45 * D))
        const pull = 0.38 * pointer.weight * reach * (1 + pointer.energy * 1.5)

        ctx.save()
        ctx.translate(ox, oy)
        ctx.rotate(rad)

        const mid = mix(colors.a, colors.b, 0.5)
        const warm = mix(colors.b, [240, 110, 100], 0.55) // crista coral-rosa, como na prancha
        const grad = ctx.createLinearGradient(0, 0, L, 0)
        grad.addColorStop(0, rgba(colors.a, 0))
        grad.addColorStop(0.14, rgba(colors.a, 1))
        grad.addColorStop(0.5, rgba(mid, 1))
        grad.addColorStop(0.72, rgba(colors.b, 1))
        grad.addColorStop(0.9, rgba(warm, 1))
        grad.addColorStop(1, rgba(warm, 0))
        ctx.strokeStyle = grad

        const yAt = (lx: number, o: number) => {
          const th = (lx / L) * r.waves * Math.PI * 2
          let y =
            A * Math.sin(th + ph) +
            o * S * (0.3 + 0.7 * Math.cos(th * 0.7 - ph * 1.3)) +
            o * S * 0.18 * Math.sin(th * 2.3 + ph * 0.8 + o * 3)
          if (pull > 0.001) {
            const g = Math.exp(-((lx - plx) ** 2) / (2 * sigma * sigma))
            y += (ply - y) * pull * g
          }
          return y
        }

        const trace = (o: number) => {
          ctx.beginPath()
          for (let lx = 0; lx <= L; lx += step) {
            const y = yAt(lx, o)
            if (lx === 0) ctx.moveTo(lx, y)
            else ctx.lineTo(lx, y)
          }
          ctx.stroke()
        }

        // superfície: gradiente horizontal (roxo → rosa → coral) que some logo
        // abaixo da crista. Desenhada numa camada à parte para combinar os dois
        // gradientes (cor na horizontal × transparência na vertical).
        if (r.fill && layerCtx) {
          layerCtx.setTransform(1, 0, 0, 1, 0, 0)
          layerCtx.clearRect(0, 0, layer.width, layer.height)
          layerCtx.setTransform(ctx.getTransform())
          layerCtx.globalCompositeOperation = 'source-over'
          layerCtx.beginPath()
          for (let lx = 0; lx <= L; lx += step * 2) {
            const y = yAt(lx, -0.5)
            if (lx === 0) layerCtx.moveTo(lx, y)
            else layerCtx.lineTo(lx, y)
          }
          layerCtx.lineTo(L, D)
          layerCtx.lineTo(0, D)
          layerCtx.closePath()
          const hgrad = layerCtx.createLinearGradient(0, 0, L, 0)
          hgrad.addColorStop(0, rgba(mix(colors.a, [20, 6, 40], 0.45), 0.7))
          hgrad.addColorStop(0.45, rgba(mix(colors.a, colors.b, 0.55), 0.85))
          hgrad.addColorStop(0.75, rgba(mix(colors.b, warm, 0.5), 0.95))
          hgrad.addColorStop(1, rgba(warm, 1))
          layerCtx.fillStyle = hgrad
          layerCtx.fill()
          const crest = yAt(L * 0.5, -0.5)
          const fade = layerCtx.createLinearGradient(0, crest - A * 1.5, 0, crest + D * 0.16)
          fade.addColorStop(0, 'rgba(0,0,0,0.9)')
          fade.addColorStop(0.25, 'rgba(0,0,0,0.55)')
          fade.addColorStop(0.6, 'rgba(0,0,0,0.18)')
          fade.addColorStop(1, 'rgba(0,0,0,0)')
          layerCtx.globalCompositeOperation = 'destination-in'
          layerCtx.fillStyle = fade
          layerCtx.fillRect(-D, -D, L + 2 * D, 3 * D)

          ctx.save()
          ctx.setTransform(1, 0, 0, 1, 0, 0)
          ctx.globalAlpha = r.fill * modeAlpha
          ctx.drawImage(layer, 0, 0)
          ctx.restore()

          // crista suave (brilho difuso, sem linha marcada)
          ctx.lineCap = 'round'
          ctx.globalAlpha = 0.1 * r.fill * modeAlpha
          ctx.lineWidth = 14
          trace(-0.5)
          ctx.globalAlpha = 0.22 * r.fill * modeAlpha
          ctx.lineWidth = 2
          trace(-0.5)
        }

        // brilho difuso do "miolo" da faixa (barato: traços largos e transparentes)
        ctx.lineCap = 'round'
        ctx.globalAlpha = 0.05 * r.alpha * modeAlpha
        ctx.lineWidth = S * 0.9
        trace(0)
        ctx.globalAlpha = 0.08 * r.alpha * modeAlpha
        ctx.lineWidth = S * 0.3
        trace(0)

        // fios
        ctx.lineWidth = 1
        for (let i = 0; i < r.lines; i++) {
          const o = i / (r.lines - 1) - 0.5
          const edge = Math.max(0.12, 1 - Math.abs(o) * 1.5)
          ctx.globalAlpha = r.alpha * edge * modeAlpha
          trace(o)
        }
        ctx.restore()
      }
      ctx.globalAlpha = 1
    }

    readColors()
    resize()

    // Atualiza cores quando o tema/modo muda (atributos do <html>).
    const themeObserver = new MutationObserver(() => {
      readColors()
      if (reduceMotion) draw(0)
    })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-accent', 'data-mode'] })

    const resizeObserver = new ResizeObserver(() => {
      resize()
      if (reduceMotion) draw(0)
    })
    resizeObserver.observe(canvas)

    if (reduceMotion) {
      draw(0)
      return () => {
        themeObserver.disconnect()
        resizeObserver.disconnect()
      }
    }

    let raf = 0
    let last = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - last < 1000 / fpsCap - 1) return
      last = now
      draw(now)
    }
    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    document.addEventListener('visibilitychange', onVisibility)

    if (interactive) {
      window.addEventListener('pointermove', onMove, { passive: true })
      window.addEventListener('pointerdown', onDown, { passive: true })
      document.documentElement.addEventListener('pointerleave', onLeave)
    }

    return () => {
      cancelAnimationFrame(raf)
      themeObserver.disconnect()
      resizeObserver.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [variant, interactive])

  return <canvas ref={canvasRef} aria-hidden className={`pointer-events-none block h-full w-full ${className}`} />
}
