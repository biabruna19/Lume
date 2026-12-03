/**
 * Marca tipográfica "LUME." — Outfit com espaçamento aberto e o ponto final
 * em violeta-magenta, como na prancha.
 */
export function LumeWordmark({ className = 'text-6xl' }: { className?: string }) {
  return (
    <span role="img" aria-label="LUME" className={`inline-flex items-end font-display font-normal leading-none tracking-[0.05em] ${className}`}>
      {/* branco → lilás bem sutil, como na prancha */}
      <span className="bg-gradient-to-b from-[#F1ECF7] to-[#C9BCDA] bg-clip-text text-transparent [:root[data-mode=light]_&]:from-fg [:root[data-mode=light]_&]:to-fg-2">LUME</span>
      <span
        aria-hidden
        className="mb-[0.06em] ml-[0.07em] inline-block size-[0.15em] rounded-full shadow-[0_0_0.2em_rgba(185,66,221,0.6)]"
        style={{ background: 'linear-gradient(135deg, #C45AE6, #A43BD9)' }}
      />
    </span>
  )
}

export function LumeTagline({ className = 'text-lg' }: { className?: string }) {
  return (
    <p className={`font-display text-[#ECE7F1] [:root[data-mode=light]_&]:text-fg ${className}`}>
      Sua vida, em{' '}
      <span className="bg-gradient-to-r from-[#F08A86] to-[#E9707F] bg-clip-text text-transparent">harmonia.</span>
    </p>
  )
}
