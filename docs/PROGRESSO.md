# Progresso do LUME

## Etapa 1.4: layout do Início aplicado ao app inteiro ✅ (03/12/2026)

Pedido: retirar a onda roxa suave de cima da abertura e seguir o layout da tela Início
([`06-inicio-alvo.png`](conversa/referencias/06-inicio-alvo.png)) em todo o app.

- **Abertura:** removidos o arco roxo do topo e a onda de trás; fica só a onda da frente.
- **App:** fundo preto liso (sem véu de fios no topo), cards grafite lisos, ícones lilás em
  quadrados escuros, sino no cabeçalho de todas as telas.
- **Sino:** abre o painel "Nenhuma notificação". É o estado real, porque os alertas chegam na Etapa 9.
- **Início:**
  - Cartão de saldo violeta → magenta → coral com **R$ 0,00 real** e botão de ocultar/mostrar
    saldo (salvo como `hideBalance`).
  - Barras dos últimos 6 meses (vazias até haver lançamentos).
  - Atalhos em quadrados escuros e "Meu Dia" em linhas.
- **Barra inferior:** aba ativa com ícone preenchido na cor do tema; "+" em gradiente violeta.
- **Agenda:** mês em pílula com setas, dia selecionado em quadrado preenchido e cartão
  "Próximos eventos" (vazio).
- **Finanças:** seletor Mensal/Anual/Personalizado, rosca vazia com "R$ 0,00" e "Últimas
  transações" vazia.
- Novo `lib/money.ts` (`formatCents`): só centavos inteiros, nunca float.
- Resultados: `tsc` ok · `oxlint` ok · `vitest` 14/14 · build ok · capturas no iPhone 13 sem
  erros no console.

## Etapa 1.3: ajuste fino de cores e ícone da abertura ✅ (03/12/2026)

Pedido: comparar a abertura feita com a imagem de referência e ajustar cores e tamanho do ícone.
Cores e proporções **medidas na imagem de referência** (`docs/conversa/referencias/`).
- **Ícone** maior (~1/3 da largura) e com estrela cheia e quase simétrica; metade de cima
  rosa-coral, de baixo violeta; halo bem discreto. Favicon e ícones do PWA regenerados.
- **LUME.** maior, lilás-acinzentado, ponto violeta-magenta. **Slogan** maior, "harmonia." coral.
- **Onda** suave (sem linha marcada): camada de trás roxa mais alta à esquerda, superfície da
  frente subindo para a crista coral-rosa à direita.
- **Botão**: violeta `#8925F6` → pink `#EF4293`, mais estreito.
- Arco roxo quase imperceptível no topo.
- Correção: a cor inicial do gradiente do tema Roxo não vaza mais para os outros temas.

## Etapa 1.2: abertura idêntica à prancha ✅ (03/12/2026)

Pedido: "faça exatamente assim" (imagem da tela de abertura).
- Composição da prancha: logo, LUME e slogan no terço superior, sobre preto.
- Fundo novo (`SilkWaves` preset `welcome`): **superfície de onda** luminosa na metade de baixo,
  roxo à esquerda → rosa → coral na crista à direita, com fios animados, crista brilhante e
  uma segunda onda mais fraca embaixo. O preenchimento combina gradiente horizontal (cor) e
  vertical (esmaecimento) numa camada própria do canvas.
- Marca em branco → lilás; "harmonia." (com o ponto) em rosa.
- **"Entrar"** abaixo do botão, como na prancha. Até o login existir (Etapa 2), ao tocar ele
  explica que o login com conta chega na próxima etapa. Não simula login.
- Removido "Planeje. Organize. Realize." (não está na prancha).
- Correção: o comprimento das ondas agora pode ser medido pela largura da tela; antes, no
  celular, só o primeiro terço do gradiente e da curva aparecia.

## Etapa 1.1: identidade com mais vida ✅ (03/12/2026)

Pedido: a identidade estava "padrão, sem vida". Refeita seguindo mais de perto a prancha.

### O que mudou
- **Logo** redesenhado: estrela alongada e inclinada, barra "/", gradientes pêssego→rosa e
  lilás→roxo; favicon e ícones do PWA regenerados.
- **Fios de seda animados** em canvas na abertura e no topo das telas, reagindo ao toque.
- **Logo interativo**: flutua, respira, inclina com o ponteiro e solta faíscas ao toque.
- **Gradientes** em todos os temas (novo `--accent-3`): botões, "+", cartão de saldo, aba ativa,
  bordas dos cards e textos de destaque.
- **Início** no estilo da prancha: cartão de saldo em gradiente profundo com fios deslizando,
  atalhos circulares com halo, coração em destaque.
- Entradas em cascata, brilho nos botões, transição suave entre abas.
- Texto da abertura não é mais selecionado ao arrastar o dedo.

### Arquivos
Novos: `components/brand/silk-waves.tsx`, `interactive-mark.tsx`, `flowing-lines.tsx`.
Alterados: `lume-mark.tsx`, `lume-wordmark.tsx`, `brand-backdrop.tsx`, `styles/index.css`,
`components/ui/{button,card,empty-state,icon-badge}.tsx`, `components/layout/{app-shell,bottom-nav}.tsx`,
`pages/{welcome,home}-page.tsx`, `public/*` (ícones), `scripts/generate-icons.mjs`.

### Resultados
`tsc` ok · `oxlint` 0 avisos · `vitest` 12/12 · build ok · verificação visual em iPhone 13 e
desktop (abertura em dois momentos da animação, toque nos fios, faíscas do logo, Início nos
temas Roxo, Azul e Rosa + Claro), sem erros no console.

## Etapa 1 — Fundação e identidade visual ✅ (03/12/2026)

### Implementado
- Monorepo npm workspaces (`apps/web`).
- PWA instalável: manifesto pt-BR, ícones (192, 512, maskable, Apple), `theme-color`,
  modo standalone, service worker com o shell em cache (abre offline) e aviso
  "Nova versão disponível" (o usuário escolhe quando atualizar).
- Design system com variáveis CSS: **7 temas × Escuro/Claro/Sistema**, aplicados antes da
  primeira pintura (sem flash) e atualizando todos os componentes.
- Marca LUME: símbolo SVG, marca tipográfica, slogan, fundo da abertura.
- Navegação da prancha: Início · Planner · [+] · Agenda · Perfil; Finanças e Metas pelo Início.
- Fluxo: Abertura → Configuração (nome, tema, modo) → Início. Guardas de rota.
- Telas: Início, Planner, Agenda (calendário mensal funcional), Finanças, Metas, Perfil
  (editar nome, tema, modo).
- Folha de **Ação rápida** com as 7 ações da especificação, **desabilitadas** e com a etapa
  em que passam a funcionar.

### Arquivos criados
`package.json`, `docs/*`, `apps/web/**` (ver `docs/02-arquitetura.md`).

### Como testar
```bash
npm install
npm run dev          # http://localhost:5173
npm test             # 12 testes
npm run build && npm run preview -w @lume/web   # testa o PWA/offline
```
Para testar no celular: `npm run dev -w @lume/web -- --host` e abra o IP da máquina na
mesma rede. A instalação como app exige HTTPS, que a Vercel fornece no deploy.

### Resultados
- `tsc -b`: sem erros · `oxlint`: 0 avisos · `vitest`: 12/12 · `vite build`: ok.
- Verificação visual (Chromium, iPhone 13, iPhone SE e 1280×800): abertura, onboarding,
  Início, ação rápida, Agenda, Finanças, Perfil, troca para Rosa e para Azul + Claro.
  Nenhum erro no console.

### Limitações conhecidas
- Preferências ficam **só neste navegador** até a Etapa 2 (conta + `user_preferences`).
- Sem login: o botão "Entrar" da prancha e o sino de notificações entram nas Etapas 2 e 9.
- Saldo, "Meu Dia", Finanças, Planner e Metas mostram estados vazios: os dados reais chegam
  nas etapas indicadas em cada tela.
- Variáveis de ambiente: nenhuma nesta etapa.
