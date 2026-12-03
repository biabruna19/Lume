import { SilkWaves } from './silk-waves'

/**
 * Fundo da abertura, como na prancha: preto em cima e, na metade de baixo,
 * uma superfície de onda luminosa (roxo → rosa → coral) com fios animados.
 * Cores do tema; decorativo (sem foco, oculto para leitor de tela).
 */
export function BrandBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* brilho difuso atrás da onda */}
      <div
        className="animate-drift absolute -left-1/4 bottom-[8%] h-[45%] w-[150%] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(closest-side, color-mix(in oklab, var(--accent) 30%, transparent), transparent)',
          opacity: 'var(--glow-strength)',
        }}
      />
      <div
        className="animate-drift absolute -right-1/3 bottom-[18%] h-[35%] w-[90%] rounded-full blur-3xl [animation-delay:-6s]"
        style={{
          background:
            'radial-gradient(closest-side, color-mix(in oklab, var(--accent-3) 32%, transparent), transparent)',
          opacity: 'var(--glow-strength)',
        }}
      />
      <SilkWaves variant="welcome" className="absolute inset-0" />
    </div>
  )
}
