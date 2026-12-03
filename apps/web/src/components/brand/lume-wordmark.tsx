/**
 * Marca tipográfica "LUME." — Outfit leve com espaçamento amplo e o ponto
 * final no rosa da marca, como na prancha de identidade.
 */
export function LumeWordmark({ className = 'text-6xl' }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="LUME"
      className={`font-display font-light tracking-[0.06em] leading-none text-fg ${className}`}>
      LUME<span className="text-brand-pink">.</span>
    </span>
  )
}

export function LumeTagline({ className = 'text-lg' }: { className?: string }) {
  return (
    <p className={`font-display text-fg-2 ${className}`}>
      Sua vida, em{' '}
      <span className="bg-gradient-to-r from-brand-pink to-brand-orange bg-clip-text text-transparent">
        harmonia
      </span>
      .
    </p>
  )
}
