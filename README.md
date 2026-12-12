# ✨ LUME

**Assistente pessoal** · _Sua vida, em harmonia._

![LUME no computador e no celular](docs/imagens/capa.webp)

O LUME é um app (PWA) para organizar a vida num lugar só: dinheiro, agenda, tarefas, hábitos, compras e metas. Instala no Android, no iPhone e no computador, funciona sem internet e sincroniza com a nuvem quando tem conexão.

**[Abrir o app →](https://lume-planner.vercel.app)**

## O que dá para fazer

**Finanças**
- Lançamento rápido em texto: "Mercado 80 reais" vira um gasto na categoria certa.
- Contas fixas e assinaturas que entram sozinhas todo mês.
- Orçamento por categoria, plano do salário e painel anual.
- Dívidas e empréstimos com lembrete.
- Importação de extrato (OFX) com conciliação.

**Organizar**
- Agenda com repetições e conexão com o Google Agenda.
- Tarefas, hábitos, rotinas e modo foco (Pomodoro).
- Lista de compras por dia, com valor e total.
- Metas com progresso.

**No dia a dia**
- Bloqueio com PIN ou Face ID/digital.
- Avisos no celular (Web Push).
- Listas compartilhadas pelo WhatsApp ou com outra pessoa do LUME.
- Temas de cores, modo claro e escuro.

## Tecnologias

React 19 · TypeScript · Tailwind CSS 4 · Vite · Supabase (PostgreSQL, Auth, Edge Functions) · PWA · Vitest · Playwright · Vercel

Escolhas importantes:
- **Local primeiro:** os dados ficam no aparelho e sincronizam com o Supabase.
- **Segurança por linha (RLS)** no banco, com testes. A chave `service_role` nunca vai para o app.
- **Dinheiro sempre em centavos inteiros**, sem erro de arredondamento.
- Testes unitários (Vitest) e de ponta a ponta com acessibilidade (Playwright + axe).

## Rodar no computador

Requer Node.js 22+.

```bash
npm install
npm run dev      # app em http://localhost:5173
npm test
npm run build
```

As chaves do Supabase ficam em `apps/web/.env.local` (não vai para o Git). Veja [Contas e deploy](docs/07-contas-e-deploy.md).

## Documentação
- [Especificação oficial](docs/conversa/ESPECIFICACAO-OFICIAL.md) e [referências visuais](docs/conversa/referencias/)
- [Histórico do desenvolvimento](docs/conversa/HISTORICO.md)
- [Auditoria](docs/01-auditoria.md)
- [Arquitetura e pastas](docs/02-arquitetura.md)
- [Banco de dados](docs/03-banco-de-dados.md)
- [Riscos e dependências](docs/04-riscos.md)
- [Plano de execução](docs/05-plano-de-execucao.md)
- [Design system](docs/06-design-system.md)
- [Contas e deploy](docs/07-contas-e-deploy.md)
- [Testes](docs/08-testes.md)
- [Progresso](docs/PROGRESSO.md)

---

Feito por [Beatriz Oliveira](https://biabruna19.github.io/Portifolio/).
