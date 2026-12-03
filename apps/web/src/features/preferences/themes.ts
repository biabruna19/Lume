/** Temas de destaque da prancha "Nossos temas". As cores ficam em styles/index.css. */
export const accentThemes = {
  roxo: { label: 'Roxo', meaning: 'Foco', swatch: ['#A78BFA', '#7C3AED'] },
  rosa: { label: 'Rosa', meaning: 'Energia', swatch: ['#F472A6', '#E0336B'] },
  azul: { label: 'Azul', meaning: 'Equilíbrio', swatch: ['#6B93FF', '#2F55F0'] },
  verde: { label: 'Verde', meaning: 'Bem-estar', swatch: ['#4AD07F', '#1E9E50'] },
  amarelo: { label: 'Amarelo', meaning: 'Otimismo', swatch: ['#FFD36B', '#F0A830'] },
  laranja: { label: 'Laranja', meaning: 'Dinamismo', swatch: ['#FF9058', '#E5561F'] },
  pretoBranco: { label: 'Preto & Branco', meaning: 'Simplicidade', swatch: ['#FFFFFF', '#C9C7D2'] },
} as const

export type AccentName = keyof typeof accentThemes
export const accentNames = Object.keys(accentThemes) as AccentName[]

export type ColorMode = 'dark' | 'light'
export type ColorModePreference = ColorMode | 'system'
