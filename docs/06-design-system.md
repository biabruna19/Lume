# 06 · Design system

Fonte: **prancha visual oficial do LUME** + paleta da especificação.

## Marca
- **Símbolo** (`LumeMark`): estrela de 4 pontas alongada, inclinada 14° e partida por uma
  barra "/" (62°). Metade superior/esquerda: pêssego `#FFC29A` → coral `#FF8A6B` → rosa
  `#F2557A`. Metade inferior/direita: lilás `#D58BFF` → roxo `#9B4DFF` → `#6425D9`. Em SVG.
- **Marca tipográfica** (`LumeWordmark`): "LUME" em Outfit Regular com espaçamento aberto e o
  ponto final como um círculo em gradiente rosa → roxo com brilho.
- **Slogan**: "Sua vida, em *harmonia*." ("harmonia" em gradiente rosa→laranja).
- As cores da marca **não mudam** com o tema escolhido.

## Cores (variáveis CSS em `apps/web/src/styles/index.css`)

| Token | Escuro | Claro |
|---|---|---|
| `bg` | `#09090D` (Preto) | `#F8F7FB` |
| `surface` | `#17151F` (Grafite) | `#FFFFFF` |
| `surface-2` / `surface-3` | `#201D2B` / `#2A2638` | `#F1EFF6` / `#E7E4EF` |
| `fg` / `fg-2` / `fg-3` | `#FFFFFF` / `#B4AEC2` / `#77718A` | `#17151F` / `#5D576C` / `#938DA3` |

**Temas de destaque** (`accent` / `accent-2` / `accent-3`). O `accent-3` é o parceiro do
gradiente, ex.: no Roxo, o gradiente vai de roxo `#8B5CF6` a rosa `#EC4899`, como na prancha:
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

## Movimento e interação

| Elemento | Comportamento |
|---|---|
| **Fios de seda** (`SilkWaves`, canvas) | Feixes de linhas finas que ondulam e se torcem. Na abertura (preset `welcome`), uma superfície de onda luminosa na metade de baixo, igual à prancha; nas telas do app, um véu discreto no topo. As cores vêm do tema (`--accent` → `--accent-3`). As linhas são atraídas pelo dedo/mouse e "vibram" ao toque. |
| **Logo vivo** (`InteractiveMark`) | Flutua, o halo respira, inclina em 3D seguindo o ponteiro e solta faíscas ao ser tocado. |
| **Entrada das telas** | Conteúdo sobe em cascata (`animate-rise` com `--d`), inclusive na troca de aba. |
| **Botões em gradiente** | Halo do tema e um brilho que atravessa o botão (`shine`). |
| **Botão +** | Gradiente, halo pulsante, ícone gira ao passar o mouse e encolhe ao tocar. |
| **Cartão de saldo** | Gradiente profundo do tema com fios brancos deslizando em loop (`FlowingLines`). |
| **Aba ativa** | Ícone na cor do tema com brilho atrás e rótulo em gradiente. |

**Desempenho e acessibilidade**
- Canvas a 60 fps na abertura e 30 fps no véu do app, com resolução limitada a 2× e pausa
  quando a aba fica oculta.
- Com "reduzir movimento" ativo no sistema, os fios são desenhados uma única vez (estáticos)
  e as animações CSS ficam desativadas.
- Todos os elementos decorativos usam `aria-hidden` e `pointer-events: none`.
