# Progresso do LUME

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
