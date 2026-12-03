/**
 * Marca tipográfica "LUME." — Outfit com espaçamento aberto e o ponto final
 * em gradiente rosa → roxo, como na prancha.
 */
export function LumeWordmark({ className = 'text-6xl' }: { className?: string }) {
  return (
    <span role="img" aria-label="LUME" className={`inline-flex items-end font-display font-normal leading-none tracking-[0.05em] text-fg ${className}`}>
      LUME
      <span
        aria-hidden
        className="mb-[0.06em] ml-[0.06em] inline-block size-[0.17em] rounded-full shadow-[0_0_0.25em_rgba(236,72,153,0.8)]"
        style={{ background: 'linear-gradient(135deg, #F2557A, #A855F7)' }}
      />
    </span>
  )
}

export function LumeTagline({ className = 'text-lg' }: { className?: string }) {
  return (
    <p className={`font-display text-fg ${className}`}>
      Sua vida, em{' '}
      <span className="bg-gradient-to-r from-[#F2557A] via-[#FF6F7D] to-[#FF9A6B] bg-clip-text text-transparent">harmonia</span>.
    </p>
  )
}
