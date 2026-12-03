# 06 · Design system

Fonte: **prancha visual oficial do LUME** + paleta da especificação.

## Marca
- **Símbolo** (`LumeMark`): estrela de 4 pontas cortada na diagonal. A metade superior vai
  do laranja `#FF8A4C` ao rosa `#F2557A`, e a inferior é roxa (`#C084FC`→`#6D28D9`). Em SVG.
- **Marca tipográfica** (`LumeWordmark`): "LUME" em Outfit Light com espaçamento amplo e o
  ponto final no rosa da marca.
- **Slogan**: "Sua vida, em *harmonia*." ("harmonia" em gradiente rosa→laranja).
- As cores da marca **não mudam** com o tema escolhido.

## Cores (variáveis CSS em `apps/web/src/styles/index.css`)

| Token | Escuro | Claro |
|---|---|---|
| `bg` | `#09090D` (Preto) | `#F8F7FB` |
| `surface` | `#17151F` (Grafite) | `#FFFFFF` |
| `surface-2` / `surface-3` | `#201D2B` / `#2A2638` | `#F1EFF6` / `#E7E4EF` |
| `fg` / `fg-2` / `fg-3` | `#FFFFFF` / `#B4AEC2` / `#77718A` | `#17151F` / `#5D576C` / `#938DA3` |

**Temas de destaque** (`accent` / `accent-2`):
Roxo (Foco) `#8B5CF6`/`#A78BFA` · Rosa (Energia) `#EC4882` · Azul (Equilíbrio) `#3B6BFF` ·
Verde (Bem-estar) `#22B45E` · Amarelo (Otimismo) `#F5B83D` (texto escuro) ·
Laranja (Dinamismo) `#F26A2E` · Preto & Branco (Simplicidade): branco no escuro, grafite no claro.

Use sempre as classes semânticas (`bg-surface`, `text-fg-2`, `bg-accent`, `bg-accent-soft`,
`bg-accent-gradient`…). Não use hex direto em componentes; é isso que faz a troca de tema
atualizar tudo.

## Tipografia
Outfit para títulos e marca; Inter para texto. Título de tela ~26px semibold. Corpo 16px
(evita o zoom automático do iOS em campos).

## Componentes e padrões
- Cantos: cards `1.25rem`, botões em pílula, ícones em quadrados `rounded-2xl`.
- Botão primário em gradiente do tema (como o "Começar" da prancha).
- **Estados vazios honestos** (`EmptyState`): explicam o que vai aparecer e em que etapa.
  Nunca dados de exemplo.
- Área de toque ≥ 44px, foco visível, `prefers-reduced-motion` respeitado, `<dialog>`
  nativo para folhas modais.
- Layout em coluna única (máx. ~576px), centralizado no computador, como na prancha.
