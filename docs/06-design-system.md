# 06 · Design system

Fonte: **prancha visual oficial do LUME** + paleta da especificação.

## Marca
- **Símbolo** (`LumeMark`): estrela de 4 pontas cheia e quase simétrica, inclinada 9° e
  partida por uma barra "/" (54°). Metade superior/esquerda: rosa-pêssego `#F9B8AC` → coral
  `#F38C98` → rosa `#E4587F`. Metade inferior/direita: violeta `#B64DF2` → `#9A2FEA` → `#7420D6`.
  Em SVG. Na abertura ocupa ~1/3 da largura da tela.
- **Marca tipográfica** (`LumeWordmark`): "LUME" em Outfit Regular, lilás-acinzentado claro
  (`#F1ECF7` → `#C9BCDA`), com o ponto final violeta-magenta (`#C45AE6` → `#A43BD9`).
- **Slogan**: "Sua vida, em *harmonia.*" ("harmonia." em coral-salmão `#F08A86` → `#E9707F`).
- **Botão principal (tema Roxo)**: gradiente violeta `#8925F6` → pink `#EF4293`
  (variável `--grad-from` → `--accent-3`; nos outros temas `--grad-from` = `--accent`).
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
- Layout da tela Início da prancha em todo o app:
  - fundo preto liso (`--bg #060309`);
  - cards grafite lisos (`--surface #100c14`, cantos ~1.15rem);
  - ícones lilás (`--accent-2`) em quadrados escuros;
  - título à esquerda e sino à direita.
- Cartões de destaque (saldo, próximos eventos) em gradiente violeta → magenta → coral.
- Barra inferior sólida; aba ativa com ícone preenchido na cor do tema; "+" em gradiente.
- Cantos: botões e seletores em pílula.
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

## Nova identidade (em aprovação, Etapa 1.5)

- Tokens: `apps/web/src/styles/theme.css`, `gradients.css` e `animations.css`.
- Componentes: `apps/web/src/components/visual/`.
- Demonstração na rota `/demo` (só em desenvolvimento ou com `VITE_DESIGN_PREVIEW=true`).
- Paleta:

| Uso | Cor |
| --- | --- |
| Preto | `#09090D` |
| Preto secundário | `#100D18` |
| Grafite | `#17151F` / `#24202E` |
| Roxo | `#8B2CF5` |
| Violeta | `#A855F7` |
| Violeta claro | `#C9A7FF` |
| Magenta | `#E83EAA` |
| Coral | `#FF795F` |
| Texto secundário | `#AAA4B5` |

- Gradiente principal: roxo → violeta → magenta → coral. Magenta e coral só nas pontas e nas
  ondas; o preto domina.
- Escala de tipos (Inter):
  - título 26–32px;
  - seção 18–20px;
  - título de cartão 15px;
  - texto 14px;
  - auxiliar 12px.
