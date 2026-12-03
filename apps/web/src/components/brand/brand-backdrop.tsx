import { SilkWaves } from './silk-waves'

/**
 * Fundo da abertura, como na prancha: preto em cima e, na metade de baixo,
 * uma superfície de onda luminosa (roxo → rosa → coral) com fios animados.
 * Cores do tema; decorativo (sem foco, oculto para leitor de tela).
 */
export function BrandBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* arco roxo bem sutil no topo, como na prancha */}
      <div
        className="absolute inset-x-[-30%] top-[-46%] h-[62%] rounded-[50%]"
        style={{
          background: 'radial-gradient(closest-side, transparent 78%, rgba(88,28,160,0.1) 94%, transparent 100%)',
          opacity: 'var(--glow-strength)',
        }}
      />
      {/* brilho difuso atrás da onda */}
      <div
        className="animate-drift absolute -left-1/4 bottom-[8%] h-[45%] w-[150%] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(closest-side, color-mix(in oklab, var(--accent) 16%, transparent), transparent)',
          opacity: 'var(--glow-strength)',
        }}
      />
      <div
        className="animate-drift absolute -right-1/3 bottom-[18%] h-[35%] w-[90%] rounded-full blur-3xl [animation-delay:-6s]"
        style={{
          background:
            'radial-gradient(closest-side, color-mix(in oklab, var(--accent-3) 18%, transparent), transparent)',
          opacity: 'var(--glow-strength)',
        }}
      />
      <SilkWaves variant="welcome" className="absolute inset-0" />
    </div>
  )
}
