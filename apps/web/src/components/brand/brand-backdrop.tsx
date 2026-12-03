import { SilkWaves } from './silk-waves'

/**
 * Fundo da abertura: auroras que derivam devagar + fios de seda animados
 * (cores do tema). Decorativo; não recebe foco nem é lido por leitor de tela.
 */
export function BrandBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="animate-drift absolute -left-1/4 top-[-10%] h-[60%] w-[90%] rounded-full blur-3xl"
        style={{ background: 'radial-gradient(closest-side, color-mix(in oklab, var(--accent) 38%, transparent), transparent)', opacity: 'var(--glow-strength)' }}
      />
      <div
        className="animate-drift absolute -right-1/4 bottom-[-12%] h-[55%] w-[95%] rounded-full blur-3xl [animation-delay:-7s]"
        style={{ background: 'radial-gradient(closest-side, color-mix(in oklab, var(--accent-3) 30%, transparent), transparent)', opacity: 'var(--glow-strength)' }}
      />
      <SilkWaves variant="hero" className="absolute inset-0" />
      {/* vinheta para manter o texto legível */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 42%, transparent 30%, color-mix(in oklab, var(--bg) 55%, transparent) 100%)' }} />
    </div>
  )
}
