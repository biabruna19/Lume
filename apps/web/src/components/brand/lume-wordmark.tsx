/**
 * Marca tipográfica "LUME." — Outfit com espaçamento aberto e o ponto final
 * em gradiente rosa → roxo, como na prancha.
 */
export function LumeWordmark({ className = 'text-6xl' }: { className?: string }) {
  return (
    <span role="img" aria-label="LUME" className={`inline-flex items-end font-display font-normal leading-none tracking-[0.05em] ${className}`}>
      {/* branco → lilás bem sutil, como na prancha */}
      <span className="bg-gradient-to-b from-fg to-[color-mix(in_oklab,var(--fg)_78%,var(--accent-2))] bg-clip-text text-transparent">LUME</span>
      <span
        aria-hidden
        className="mb-[0.06em] ml-[0.06em] inline-block size-[0.17em] rounded-full shadow-[0_0_0.25em_rgba(236,72,153,0.8)]"
        style={{ background: 'linear-gradient(135deg, #F2557A, #C04CF5)' }}
      />
    </span>
  )
}

export function LumeTagline({ className = 'text-lg' }: { className?: string }) {
  return (
    <p className={`font-display text-fg ${className}`}>
      Sua vida, em{' '}
      <span className="bg-gradient-to-r from-[#F2557A] to-[#E8508F] bg-clip-text text-transparent">harmonia.</span>
    </p>
  )
}
