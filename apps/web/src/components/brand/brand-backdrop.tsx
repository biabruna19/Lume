/**
 * Fundo decorativo da abertura: brilho violeta e ondas roxo→rosa→laranja na base,
 * como na prancha. Puramente decorativo (aria-hidden).
 */
export function BrandBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" style={{ opacity: 'var(--glow-strength)' }}>
      <svg className="h-full w-full" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="bd-glow" cx="50%" cy="32%" r="55%">
            <stop offset="0" stopColor="#8B5CF6" stopOpacity="0.3" />
            <stop offset="1" stopColor="#8B5CF6" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="bd-wave" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#6D28D9" stopOpacity="0.7" />
            <stop offset="0.55" stopColor="#F2557A" stopOpacity="0.7" />
            <stop offset="1" stopColor="#FF8A4C" stopOpacity="0.6" />
          </linearGradient>
          <linearGradient id="bd-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7C3AED" stopOpacity="0.35" />
            <stop offset="1" stopColor="#7C3AED" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="400" height="800" fill="url(#bd-glow)" />
        <path d="M0 610 C 110 520, 230 700, 400 560 L 400 800 L 0 800 Z" fill="url(#bd-fill)" />
        <path d="M0 610 C 110 520, 230 700, 400 560" stroke="url(#bd-wave)" strokeWidth="3" fill="none" />
        <path d="M0 650 C 140 570, 250 735, 400 615" stroke="url(#bd-wave)" strokeWidth="1.5" fill="none" opacity="0.55" />
      </svg>
    </div>
  )
}
