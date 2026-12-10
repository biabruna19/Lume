# Progresso do LUME

## Lista de compras e "Organizar" (10/12/2026)
- **Lista de compras** (Organizar → Compras): checklist para mercado e qualquer compra (Casa,
  Farmácia, Roupas, Presentes, Outros). Cada item pode ser para **hoje**, **daqui 2 dias**, **quando eu
  receber** (próxima entrada fixa), outro dia ou sem data. Valor opcional, total por grupo, "Enviar"
  pelo WhatsApp, "Comprados" com "Limpar". Aviso no sino e no celular no dia da compra. O que é
  "quando eu receber" entra no plano do salário. Banco: `20261211000000_compras.sql` (07 §10).
- **Ondas novas**: camadas que deslizam de lado bem devagar (inspiradas no rodapé do site de doces),
  delicadas, com fio de luz na crista, seguindo a cor do tema. Paradas com "reduzir movimento".
- "Planner" passou a se chamar **Organizar** (rotas iguais). Logo maior na tela do PIN.
- `vitest` 236/236 · `e2e` 124/124 · RLS ok · app inicial 496,3 kB.

## Versão 3 (10/12/2026)
- **Guia novo**: cada passo acende a própria função na tela (lançamento rápido, saldo/Finanças,
  botão +, Agenda, Planner, sino, Perfil) com uma caixa de texto ao lado. "Pular" e "Voltar" em todos.
- **Abertura rápida no iPhone**: o app abre com o login salvo no aparelho, sem esperar a internet; a
  renovação acontece em segundo plano. Animação curta da marca a cada abertura.
- **Rotinas** com resumo do dia (anel de progresso), linha do tempo de "Hoje" e "Na semana".
- **Bloqueio do app**: PIN de 4 a 6 números (guardado só como resumo PBKDF2) e Face ID/digital
  (WebAuthn do próprio aparelho). Bloqueia ao abrir e depois de 0, 1, 5 ou 15 min fora. Perfil → Bloqueio.
- **Dívidas e empréstimos** (Finanças → Dívidas e empréstimos): quem te deve e quem você deve,
  pagamentos parciais, quitar, lembrete no dia combinado (sino e celular) e "Lembrar no WhatsApp".
- **Foto do perfil**: reduzida no aparelho para 256 px (JPEG) e sincronizada com a conta.
- **Plano do salário** no Início: depois que a entrada fixa cai, mostra contas fixas, metas (o
  necessário por mês até o prazo) e o que sobra livre.
- **Compartilhados**: lista, meta ou agenda da casa com outra pessoa do LUME. Convite por link
  (WhatsApp) ou por e-mail; resumo em texto para mandar no WhatsApp a quem não usa o app. Precisa de
  internet e de conta. Banco: migração `20261210000000_versao3.sql` (07 §9).
- `vitest` 232/232 · `e2e` 118/118 · RLS ok · app inicial 495,8 kB.

## Mais ajustes (10/12/2026)
- Finanças com "< Início". Nova ideia de hábito: Meditar (10 minutos por dia).
- Rotinas numa função só: o que se repete na Agenda, as contas e entradas fixas e as tarefas que
  repetem aparecem junto das rotinas, em "Hoje" e "Outros dias" (sem seção separada).
- Rodapé só com a logo; versão e autoria em letra pequena no Perfil, abaixo do Modo.
- Assistente (próxima versão) num cartão só, com os benefícios em lista.

## Ajustes de uso (10/12/2026)
- Mais espaço entre títulos e campos no app inteiro. Os exemplos dos campos rápidos (lançamento,
  nova tarefa, novo compromisso) só aparecem até o primeiro uso. Saíram as dicas longas da Agenda
  e do Planner.
- Entrar/criar conta: sem o texto de "dados guardados"; "Esqueci minha senha" logo abaixo da senha.
- Assistente: a tela inteira fica para a próxima versão e explica os benefícios da IA.
- Início: a onda de baixo segue a cor do tema.
- Planner: saíram o modo foco e o gráfico de produtividade; ícone de caderno. Nova seção
  **Se repete sozinho** em Rotinas: compromissos que repetem, contas e entradas fixas (salário,
  vale-transporte, aluguel) e tarefas que repetem aparecem sozinhos; tocar abre a edição do original.
- Agenda antes do Planner na barra. Tarefa aparece com cartão tracejado e o selo "Tarefa"; legenda
  curta explica compromisso × tarefa.
- Finanças: seta "< Finanças" no Fechamento e no Painel anual.
- Perfil: saíram "Exportar meus dados" e o modo "Sistema"; rodapé com logo, versão e autoria separados.

## Bancos para a parte 2 (09/12/2026)
- Conexão com o banco (Pluggy) e importação de extrato (OFX) ficam para a parte 2, junto com a IA.
  A tela Bancos mostra só o aviso "Em breve"; o cartão em Finanças diz "Em breve". O código segue
  guardado e testado; liga com `VITE_OPEN_FINANCE=on` (07 §6). Função `bank` em arquivo único em
  `supabase/painel/bank.ts`.
- `vitest` 221/221 · `e2e` 108/108.

## Avisos no celular ligados (09/12/2026)
- Chaves VAPID na Vercel e no Supabase, função `send-notifications` publicada (Verify JWT desligado,
  protegida pelo `CRON_SECRET`) e agendador a cada 5 minutos. Teste no celular recebido.

## Guia de primeiros passos e IA para depois (09/12/2026)
- **Guia**: aparece uma vez depois do primeiro cadastro, em 6 passos curtos (lançar gasto,
  finanças, planner, agenda e metas, avisos e assistente). Tem "Pular" em todos os passos e termina
  com "Fazer meu primeiro lançamento". Dá para rever em Perfil → Guia do LUME.
- **Assistente**: a conversa com IA fica para uma próxima versão; a tela avisa isso. Os comandos do
  dia a dia continuam funcionando. Para ligar depois: 07-contas-e-deploy §5.
- `vitest` 217/217 · `e2e` 110/110 · app inicial 498 kB.

## Google Agenda retirado (09/12/2026)
- A pedido, saiu a ligação com o Google Agenda: cartão da Agenda, Edge Function `google-calendar`
  e a conversão Google ↔ LUME. A Agenda do LUME continua igual. Excluir conta não mexe mais no
  Google. O login com Google continua.
- `vitest` 217/217.

## E-mails pelo próprio LUME (09/12/2026)
- Nova página `/confirmar`: os links de confirmação de conta, nova senha e troca de e-mail apontam
  para o LUME (não para o endereço do Supabase). Link expirado mostra aviso e o botão certo.
- `vitest` 230/230 · `e2e` 106/106 · app inicial 498 kB.

## Versão 2 (07/12/2026)

### Implementado
- **Temas novos**: Cereja (Paixão), Turquesa (Calma) e Grafite & Dourado (Elegância), nos modos
  escuro e claro. O banco aceita os três (migração `20261209000000_versao2.sql`).
- **Cores de estado**: sucesso (verde), atenção (âmbar) e informação (azul), com tons próprios
  para o tema claro. Concluído e "Pronto" ficam em verde; atrasado, vencido e "prazo passou" em
  âmbar; erros continuam em vermelho. O sino usa as mesmas cores.
- **Início**: saiu o coração ao lado do nome.
- **Orçamento do mês por categoria** (Finanças): limite por categoria, barra de quanto já foi gasto,
  aviso "Perto do limite" (a partir de 80%) e "Passou do limite". O sino também avisa.
- **Contas fixas e assinaturas** (Finanças): aluguel, streaming, salário… O lançamento aparece
  sozinho no dia de cada mês (dia 31 cai no último dia dos meses curtos). Dá para encerrar (os
  lançamentos já criados ficam) ou excluir. Um lançamento apagado à mão não volta, e dois
  aparelhos não criam o mesmo lançamento duas vezes.
- **Painel anual** (`/financas/ano`): entradas, saídas, resultado, quanto guardou, gráfico mês a
  mês (entradas × saídas), categorias do ano e mês de mais gastos.
- **Exportar meus dados** (Perfil): baixa um arquivo JSON com tudo o que o LUME guarda.
- **Excluir conta** (Perfil → Sua conta): pede para digitar EXCLUIR. Apaga a conta e todos os
  dados no servidor (Edge Function `delete-account`), desliga Google Agenda e bancos e limpa o
  aparelho.
- **Modo foco** (`/planner/foco`): Pomodoro de 25 ou 50 minutos, com pausas curtas, pausa longa a
  cada 4 blocos e tarefa opcional. Continua certo se a tela apagar; mostra os blocos do dia.
- **Atalhos do app** (segurar o ícone no Android ou no computador): Nova despesa, Nova entrada,
  Planner, Agenda e Modo foco.

### Resultados
`tsc -b` ok (funções do Supabase conferidas com o TypeScript) · `oxlint` 0 avisos ·
`vitest` 228/228 · `e2e` 106/106 (novo fluxo da versão 2; painel anual e foco na varredura de
telas e de acessibilidade) · `test:db` 126/126 · `check:secrets` ok · `vite build` ok (app
inicial 498 kB).

### O que falta para valer no ar
- Rodar no Supabase a migração `20261209000000_versao2.sql`.
- Publicar a função `delete-account` (ver `07`, seção 8).

## Ajustes pós-publicação + Google Agenda (07/12/2026)

### Implementado
- **Publicação**: o app está no ar na Vercel, ligado ao Supabase. Um erro impedia o cadastro e o
  login: a URL do Supabase foi copiada com `/rest/v1/` no fim. Agora o app aceita a URL com ou sem
  esse final, e o erro de login mostra a causa (ou o código, quando é desconhecida).
- **Logo**: no tema claro, o nome "LUME" fica preto e a estrela continua colorida. A abertura tem
  fundo sempre escuro e mantém o nome claro.
- **Onda parada**: a onda da abertura no computador e a onda de fundo das telas não se mexem mais.
  A barra inferior agora é sólida e o fundo fica numa camada própria, o que acaba com as linhas
  "piscando" ao rolar.
- **Crédito**: "Desenvolvido por Beatriz Oliveira", em letra pequena, no rodapé do Perfil e na
  barra lateral do computador.
- **Início só com o que existe**: Meu Dia, Próximos compromissos, Metas e Dicas só aparecem quando
  têm conteúdo. Saíram os convites ("Nova meta", "Novo compromisso", "Nova tarefa para hoje"), a
  frase "Que tal organizar seu dia?", a dica fixa do lançamento rápido e o atalho de pergunta ao
  assistente. Também saíram os subtítulos decorativos das telas (Finanças, Fechamento, Agenda,
  Metas, Bancos, Notificações, Assistente).
- **Google Agenda (mão dupla)**: cartão na Agenda para **Conectar**, **Sincronizar agora** e
  **Desconectar**.
  - O que muda no Google entra no LUME; o que é criado, editado ou excluído no LUME vai para o
    Google. Se mudou dos dois lados, vale a mudança mais recente.
  - A Agenda sincroniza sozinha ao abrir, se passou mais de 10 minutos.
  - Edge Function `google-calendar`: autorização OAuth do Google com proteção anti-CSRF; o token
    fica só no servidor. Usa a agenda principal e converte fusos, dia inteiro e repetição.
  - Migração `20261208000000_google_agenda.sql`.

### Resultados
`tsc -b` ok (e a função do Google conferida com o TypeScript) · `oxlint` 0 avisos ·
`vitest` 210/210 (13 novos da conversão Google ↔ LUME) · `e2e` 96/96 · `test:db` 119/119 ·
`vite build` ok (app inicial 495 kB).

### Limitações
- O Google Agenda **não foi testado com o Google de verdade** (precisa das chaves no Supabase; ver
  `07`, seção 7).
- Só a agenda principal do Google.
- Exceções de eventos que repetem (uma ocorrência alterada ou excluída no Google) não entram.
- Regras de repetição que o LUME não entende entram como evento único.
- Enquanto o app do Google estiver em "Teste", só os usuários de teste conseguem conectar.

## Etapa 12: Testes finais ✅ (06/12/2026)

### Implementado
- **Testes de ponta a ponta (Playwright)** no build de produção, em dois perfis: celular (Pixel 7)
  e computador. 11 fluxos do checklist da especificação:
  - cadastro local (abertura → nome → tema → Início, persiste ao recarregar);
  - lançamento rápido "Mc Donalds - 80 reais", edição de valor e categoria e o LUME aprendendo a
    categoria para a próxima vez;
  - parcelamento "TV 1200 em 3x" (3 parcelas, 3 meses, soma exata);
  - fechamento do mês e download do extrato em CSV;
  - extrato OFX: só vira lançamento ao aplicar, reimportar não duplica, e um gasto já lançado à
    mão é conciliado em vez de duplicado;
  - tarefas (criar e concluir) e compromissos (aparecem no Início);
  - sino com tarefa atrasada e preferências de avisos salvas;
  - tema claro na hora e depois de recarregar;
  - assistente: o pedido vira cartão e só salva ao confirmar;
  - dados continuam ao fechar e abrir o app.
- **Varredura de todas as telas** (17 rotas + abertura, configuração e login), nos temas escuro e
  claro, no celular e no computador, e de novo em 360 px e 768 px:
  - **acessibilidade** com axe (WCAG 2.1 A/AA): **zero violações**;
  - **sem rolagem lateral**;
  - qualquer erro de JavaScript ou no console reprova o teste.
- **Correções encontradas pelos testes**:
  - contraste do texto auxiliar (escuro e claro), do valor de entradas no tema claro, da frase do
    logo e do item ativo da barra inferior no tema claro;
  - nomes acessíveis que não batiam com o texto visível (metas, projetos, tarefas, hábitos,
    lançamentos, agenda, contas);
  - estrutura do calendário mensal para leitores de tela;
  - Início em telas de 360 px: o cabeçalho e o cartão de saldo passavam da borda.
- **Segurança**:
  - teste geral no banco: **RLS ligado em todas as tabelas**, visitante sem login sem nenhum acesso
    e funções privilegiadas fechadas (agora com as permissões padrão do Supabase simuladas);
  - `npm run check:secrets`: reprova o build se tiver `service_role`, chave da Anthropic ou da
    Pluggy, chave privada ou JWT que não seja a chave pública;
  - cabeçalho `Content-Security-Policy` (`frame-ancestors 'none'`, `base-uri 'self'`,
    `object-src 'none'`, `form-action 'self'`);
  - Edge Functions revisadas: todas conferem o login (ou o segredo do agendador) e usam o id da
    pessoa vindo do token.
- **CI**: novo job `e2e` (Playwright) e verificação de segredos depois do build.
- **`docs/08-testes.md`**: cada item do checklist e onde ele é testado.
- Dependências novas (só de desenvolvimento): `@playwright/test` 1.63.0 e `@axe-core/playwright`.

### Resultados
`tsc -b` ok · `oxlint` 0 avisos · `vitest` 193/193 · `e2e` 96/96 (22 de fluxos + 74 de telas) ·
`test:db` 115/115 · `check:secrets` ok · `vite build` ok (app inicial 496 kB) ·
`npm audit --omit=dev` 0 vulnerabilidades.

### Limitações
- Login real, sincronização entre aparelhos, Web Push, IA e Open Finance dependem das contas
  configuradas (`07`). A lógica de cada um tem testes com o serviço simulado; os testes E2E rodam
  no modo deste aparelho.
- A CSP não restringe scripts e conexões (`script-src`/`connect-src`) para não quebrar o
  Supabase e o widget da Pluggy sem testá-los de verdade; dá para apertar depois do primeiro deploy.
- 4 avisos moderados do `npm audit` em ferramentas de build do PWA (não vão para o navegador).
- Os testes E2E rodam só no Chromium (o navegador instalado aqui); Safari/iPhone não testado.

## Etapa 11: Integração bancária ✅ no código (06/12/2026). O Open Finance depende das credenciais da Pluggy.

### Implementado
- **Tela Bancos e importação** (`/financas/bancos`, atalho em Finanças).
- **Open Finance pela Pluggy (somente leitura)**: "Conectar banco" explica o que será lido e
  abre o widget oficial da Pluggy, onde a pessoa escolhe o banco e autoriza. **A senha do banco
  não passa pelo LUME** e nada é guardado aqui. Depois: contas e cartões com saldo, fatura,
  limite disponível e vencimento; "No LUME é" vincula cada conta do banco a uma conta/cartão do
  LUME; **Atualizar**, **Reconectar** (quando o banco pede) e **Revogar acesso** (apaga a conexão
  na Pluggy e aqui; os lançamentos já importados continuam).
- **Edge Function `bank`**: cria o token do widget com o id da pessoa, confere que a conexão é
  dela, busca contas e movimentações (90 dias na primeira vez; depois, as novidades) e grava em
  `bank_*`. O app só lê. Endpoints e campos conferidos no SDK oficial da Pluggy.
- **Extrato em arquivo (OFX)**: funciona **sem conta e sem provedor**. Lê conta corrente,
  poupança e cartão (OFX 1.x e 2.x, acentos em Windows-1252), mostra o saldo do banco e pergunta
  a qual conta/cartão do LUME o arquivo pertence. O arquivo não sai do aparelho.
- **Conciliação**: cada movimentação chega com uma sugestão:
  - **Conciliar** com um lançamento feito à mão (mesmo valor, data até 4 dias de diferença,
    mesma conta/cartão quando os dois dizem; parcela N usa a data da parcela). Fica um só.
  - **Importar** como lançamento novo, com descrição legível e categoria (mesmas regras do
    lançamento rápido e o que a pessoa já ensinou), categoria editável antes.
  - **Ignorar** pagamento de fatura visto na conta (os gastos já vêm do cartão).
  - "Aplicar sugestões" resolve tudo de uma vez; nada vira lançamento sem esse toque.
  - Movimentações pendentes no banco só aparecem: entram para revisar quando forem processadas.
  - Mostra **data da compra** e **data de processamento bancário** quando são diferentes.
- **Sem duplicar**: cada lançamento guarda a chave da movimentação (`import_key`, única por pessoa
  no banco). Importar o mesmo arquivo ou buscar de novo no banco não cria nada repetido; a mesma
  movimentação importada em dois aparelhos fica uma só na sincronização.
- Migração `20261207000000_integracao_bancaria.sql` (`bank_connections`, `bank_accounts`,
  `bank_transactions`, `transactions.import_key`) + 12 testes de segurança.
- Dependência nova: `pluggy-connect-sdk` (widget oficial). Só é baixado ao tocar em "Conectar".

### Resultados
`tsc -b` ok · `oxlint` 0 avisos · `vitest` 193/193 · `test:db` 111/111 · `vite build` ok (app inicial
496 kB; a tela de bancos 30 kB e o widget da Pluggy 93 kB carregam à parte). Conferido na tela
(celular escuro e computador claro) com um extrato OFX de teste: 1 conciliada, 3 importadas,
1 ignorada; sem erros no console e sem rolagem lateral.

### Limitações
- **O Open Finance não foi testado com a Pluggy de verdade** aqui (sem credenciais, e a documentação
  da Pluggy não abriu neste ambiente; usei os tipos do SDK oficial). Depende de criar a conta na
  Pluggy, cadastrar `PLUGGY_CLIENT_ID`/`PLUGGY_CLIENT_SECRET` e publicar a função (ver `07`, seção 6).
  Sem isso, a tela explica e o OFX funciona normalmente.
- Sem webhooks: as novidades são buscadas ao abrir a tela (se passou mais de 6 h) e em "Atualizar".
- Movimentações "ignoradas" ficam marcadas só neste aparelho.
- Saldos do banco aparecem para conferir, mas não mudam o saldo do LUME.
- O OFX não traz parcelas; transferências entre as próprias contas não são reconhecidas sozinhas
  (aparecem para importar ou ignorar).
- Sem CSV: cada banco usa um formato diferente; o OFX é o padrão de exportação.

## Etapa 10: Assistente inteligente ✅ no código (06/12/2026). A IA depende da configuração no servidor.

### Implementado
- **Tela Assistente** (`/assistente`, botão ✦ no Início e item na lateral do computador): conversa
  com sugestões prontas, respostas com listas e destaques, botões de atalho, "Ouvir" e "Nova conversa".
- **Modo local (sem IA, sem internet)**: as frases do dia a dia são entendidas por regras no
  próprio aparelho, sem enviar nada a ninguém. Funcionam todos os exemplos da especificação:
  organizar a semana, quanto posso gastar no fim de semana (ou hoje/na semana/no mês), contas
  dos próximos 7 dias, economizar para uma viagem, criar tarefa ("amanhã às 10h"), quanto gastei
  com alimentação este mês, prioridades e "Registre Mc Donalds - 80 reais"; também saldo, resumo,
  agenda, tarefas, hábitos, metas e dicas.
- **Confirmação de ações**: nada é gravado sem tocar em **Confirmar**. Cada ação vira um cartão
  (lançamento, tarefa, compromisso, meta, ajuste de tarefa) com Confirmar/Cancelar,
  "Confirmar todas" e "Ver" depois de salvo. A gravação usa os mesmos caminhos das telas
  (sincroniza normalmente).
- **IA para pedidos abertos** (Claude, pela Edge Function `assistant` do Supabase): só com conta e
  depois de a pessoa aceitar o aviso de que os dados consultados vão para a Anthropic (dá para
  desligar a qualquer momento). A IA **não acessa o banco**: ela só pede ferramentas declaradas
  (9 de leitura e 5 de ação); quem executa é o app, com os dados da própria pessoa. As de ação
  apenas preparam cartões para confirmar. A chave da API fica só nos segredos do Supabase; a
  função confere o login e aplica um limite diário por pessoa (padrão 60 pedidos).
- **Dicas de economia** (pendente da Etapa 5): categorias que subiram ou caíram em relação ao mesmo
  trecho do mês anterior, assinaturas e cobranças que se repetem, parcelas futuras, quanto daria
  para economizar por ano e um limite realista. Aparecem em "Sugestões" no Início e no assistente.
- **Voz**: ditado pelo microfone (português, onde o navegador permite) e "Ouvir" lê a resposta.
- Conversa e escolha da IA ficam só no aparelho e são apagadas ao sair da conta.
- Migração `20261206000000_assistente.sql` (`assistant_usage` + função de cota que só o servidor
  executa) + 7 testes de segurança.

### Resultados
`tsc -b` ok · `oxlint` 0 avisos · `vitest` 177/177 · `test:db` 99/99 · `vite build` ok (app inicial
498 kB; a tela do assistente carrega à parte, 47 kB). Conferido na tela (celular escuro e computador
claro), sem erros no console e sem rolagem lateral. A Edge Function foi conferida contra os tipos do SDK.

### Limitações
- **A IA não foi testada com uma chave real** aqui: depende de publicar a função e cadastrar
  `ANTHROPIC_API_KEY` (ver `07-contas-e-deploy.md`, seção 5). Sem isso, o modo local continua
  funcionando e os pedidos abertos recebem a lista do que dá para pedir.
- As regras locais cobrem os jeitos mais comuns de pedir; frases muito diferentes vão para a IA.
- Ao usar a IA, os dados consultados naquela conversa são enviados à Anthropic.
- A voz depende do navegador (no Chrome, o ditado passa pelo serviço de voz do Google; Safari e
  Firefox variam). "Ouvir" funciona na maioria.
- A conversa não é sincronizada entre aparelhos.
- "Quanto posso gastar" desconta só as contas da Agenda até o fim do mês (não a fatura do cartão).
- Guardar dinheiro numa meta pelo assistente não cria lançamento (igual à tela de Metas).

## Etapa 9: Notificações ✅ no código (05/12/2026). Falta conferir o push nos aparelhos.

### Implementado
- **Central de avisos (sino)** com dados reais: contas atrasadas e a vencer (faturas incluídas),
  compromissos e tarefas de hoje, tarefas atrasadas, hábitos que faltam (depois do horário
  escolhido), prazos de metas, limite de gastos do mês (80% e 100%), uso do limite dos cartões,
  resumo da semana e fechamento do mês. Ponto no sino só para o que é novo; tocar leva à tela certa.
- **Preferências** (Perfil → Notificações): liga/desliga cada tipo, **antecedência** (contas,
  compromissos, tarefas, metas), **frequência** dos lembretes de conta atrasada (todo dia, a cada
  3 dias, uma vez, não lembrar), horários, dia do resumo semanal e limite de gastos do mês.
  Ficam no aparelho e, com conta, valem em todos os aparelhos (`notification_settings`).
- **Avisos no celular (Web Push, VAPID)**: "Ativar neste aparelho" pede permissão e registra o
  aparelho; "Testar aqui" mostra um aviso; "Desativar". iPhone/iPad: explica que precisa do app
  instalado (iOS 16.4+). Sair da conta desliga os avisos deste aparelho.
- **Agenda de envio**: o app calcula os avisos dos próximos 14 dias e guarda em `notifications`
  (chave única por aviso: reenviar não duplica; pagou a conta ou concluiu a tarefa, o aviso
  pendente é apagado). Só é gravada quando a conta ativou avisos no celular.
- **Edge Function `send-notifications`** (Supabase): a cada 5 minutos envia o que chegou na hora,
  marca como enviado, não envia o que atrasou mais de 2 h, desativa aparelhos que não existem mais
  e apaga enviados com mais de 30 dias. Protegida pelo segredo do agendador; a chave privada VAPID
  fica só nos segredos do Supabase.
- Migração `20261205000000_notificacoes.sql` (`push_subscriptions`, `notifications`,
  `notification_settings`) + testes de segurança (o app não consegue marcar `sent_at`).
- A camada de sincronização passou a ser baixada só com conta (app inicial menor).

### Resultados
`tsc -b` ok · `oxlint` 0 avisos · `vitest` 161/161 · `test:db` 92/92 · `vite build` ok (app inicial 496 kB).
Conferido na tela (celular escuro e computador claro), sem erros no console.

### Limitações
- **O push não foi testado em aparelho real** aqui: depende de configurar as chaves VAPID, a
  função e o agendador (ver `07-contas-e-deploy.md`, seção 4). O sino já funciona.
- A agenda de envio é refeita quando o app abre ou os dados mudam: quem passar mais de 14 dias
  sem abrir o app deixa de receber até abrir de novo.
- Um hábito marcado **sem internet** só cancela o lembrete quando sincronizar.
- Os horários seguem o fuso do aparelho que montou a agenda.

## Etapa 8: Metas e projetos ✅ no código (04/12/2026)

### Implementado
- **Metas financeiras**: valor a juntar, prazo (com atalhos de 3, 6 e 12 meses), categoria
  (viagem, compra, reserva, curso, mudança, projeto, saúde, outra), descrição e observações.
  **Aportes e retiradas** com data e observação; o progresso vem da soma deles.
- **Quanto guardar**: por mês e por semana até o prazo (centavos inteiros, arredondando para
  cima para sempre alcançar a meta). **Simulação** "se eu guardar X por semana/mês": em quanto
  tempo chega e se cabe no prazo. Com 2 meses ou mais de aportes, mostra também o ritmo recente.
- **Metas pessoais**: progresso por **etapas** (checklist) e **tarefas ligadas**; orçamento opcional.
- **Projetos**: tarefas com subtarefas (as do Planner, ligadas ao projeto), início e entrega,
  orçamento e metas ligadas (mostra quanto já foi guardado para o projeto).
- Concluir, reabrir, pausar e excluir (excluir não apaga tarefas: elas ficam no Planner).
- **Tarefas**: o editor ganhou os campos Projeto e Meta.
- **Agenda**: prazos das metas e início/entrega dos projetos aparecem sozinhos (sem cópia).
- **Início**: "Metas em andamento". **Fechamento mensal**: quanto foi guardado em cada meta.
- **"+" → Criar meta / Criar projeto** (todas as ações rápidas funcionam agora).
- **Sincronização**: metas e projetos sobem antes das tarefas, que apontam para eles.
  Migração `20261204030000_metas_projetos.sql` (`projects`, `goals`, `goal_contributions`,
  `tasks.project_id`/`goal_id`) + 12 testes de segurança.
- Os editores de tarefa, nota e lançamento passaram a carregar só quando abertos.

### Resultados
`tsc -b` ok · `oxlint` 0 avisos · `vitest` 150/150 · `test:db` 84/84 · `vite build` ok (app inicial 499 kB).
Conferido na tela (celular e computador, escuro e claro), sem rolagem lateral.

### Limitações
- Um aporte **não cria lançamento** nas Finanças (nem o contrário): é o registro do que você
  separou para a meta. Ligar aporte a um lançamento/conta fica para depois.
- O gasto real de um projeto ainda não é somado a partir das Finanças (o orçamento é informado).
- Avisos de prazo de meta: ✅ na Etapa 9.

## Etapa 7: Agenda integrada ✅ no código (04/12/2026)

### Implementado
- **Compromissos** com tipo: compromisso, reunião, consulta, viagem, data importante,
  lembrete, vencimento e evento. Data, dia inteiro ou horário de início/fim, vários dias
  (viagens), local, observações e repetição (todo dia, dias úteis, semanal, mensal, anual).
- **Criar escrevendo**: "Dentista segunda 15h", "Reunião amanhã 9h às 10h30",
  "Aniversário da mãe 12/03" (repete todo ano), "Conta de luz todo dia 10 R$ 180".
  O tipo é reconhecido pelas palavras; mostra como entendeu antes de salvar.
- **Vencimentos** com valor e "marcar como paga" em cada ocorrência; não pagos depois da
  data aparecem como vencidos.
- **Visões Dia, Semana e Mês** (calendário com ponto nos dias com pendências).
- **Agenda integrada, sem duplicar cadastros**: une compromissos, tarefas com horário
  (concluir direto na agenda) e vencimentos das faturas dos cartões (valor que falta pagar;
  tocar abre o cartão). Na visão do dia, as tarefas sem horário viram um atalho para o Planner.
- **Início**: "Próximos compromissos" dos próximos 7 dias (contas vencidas primeiro).
- **"+" → Criar compromisso** escrevendo ou pelo formulário completo.
- **Sincronização** dos compromissos. Migração `20261204020000_agenda.sql` (tabela
  `calendar_events`, já com `source`/`external_event_id` para o Google Calendar) + 9 testes de segurança.

### Resultados
`tsc -b` ok · `oxlint` 0 avisos · `vitest` 138/138 · `test:db` 72/72 · `vite build` ok (app inicial 494 kB).
Conferido na tela (celular e computador, escuro e claro), sem rolagem lateral.

### Limitações
- Editar ou excluir **uma só ocorrência** de um compromisso que repete ainda não existe
  (vale para a série toda).
- Marcar um vencimento como pago não lança a despesa automaticamente (registre pelo "+").
- **Metas com prazo e eventos de projetos** entram na agenda com a Etapa 8; **lembretes
  com aviso** (notificação), na Etapa 9; **Google Calendar**, numa etapa futura (o banco já está preparado).

## Etapa 6 (2ª parte): hábitos, rotinas, notas e produtividade ✅ no código (04/12/2026)

### Implementado
- **Planner com quatro seções**: Tarefas, Hábitos, Rotinas e Notas.
- **Hábitos**: frequência (todo dia, dias da semana ou N vezes por semana), meta do dia com
  unidade ("8 copos": cada toque soma um), ícone e cor. Sequência atual, taxa dos últimos
  30 dias e histórico de 6 semanas (toque num dia para corrigir). Pausar mantém o
  histórico. Modelos para começar (água, leitura, estudo, treino, sono) só preenchem o
  formulário.
- **Rotinas**: nome, horário, dias e passos (reordenáveis). Nos dias escolhidos aparecem na
  aba Hoje com os passos para marcar e o progresso.
- **Notas**: título opcional, texto, cor, fixar no topo e busca sem acento. Também pelo "+".
- **Reordenar arrastando** tarefas sem horário (toque ou mouse; no teclado, ↑ e ↓) e hábitos.
  Tarefa nova entra conforme a prioridade (alta no topo); com horário, a hora manda.
- **Produtividade** (aba Semana): concluídas por dia, comparação com a semana anterior,
  % no prazo e % dos hábitos cumpridos.
- Aba Hoje e "Meu Dia" mostram rotinas e hábitos do dia.
- **Sincronização** de hábitos, registros, rotinas e notas. Migração
  `20261204010000_habitos_rotinas_notas.sql` + 11 testes de segurança.
- Telas além do Início carregam sob demanda (app inicial: 474 kB).

### Resultados
`tsc -b` ok · `oxlint` 0 avisos · `vitest` 126/126 · `test:db` 63/63 · `vite build` ok.
Conferido na tela (celular e computador, escuro e claro), sem rolagem lateral.

### Limitações
- **Lembretes** de tarefas, hábitos e rotinas: com as notificações (Etapa 9).
- Arrastar tarefa para outro dia: por enquanto, pelo editor (data) ou "Mover para hoje".
- Ao ligar o Supabase: rodar as **6** migrações, na ordem do nome.

## Etapa 6 (1ª parte): Planner — tarefas e listas ✅ no código (04/12/2026)

### Implementado
- **Criar tarefa escrevendo** (Planner, ação rápida "+" e Início): "Ligar para o banco
  amanhã às 15h", "Academia toda segunda e quarta 7h", "Pagar aluguel todo dia 10 !alta",
  "Comprar pão #Casa". Mostra como entendeu antes de salvar; dá para desfazer.
- **Editor**: título, data, horário, prioridade (nenhuma/baixa/média/alta), lista,
  repetir (todo dia, dias úteis, semanal, mensal, anual), subtarefas, observações, excluir.
- **Repetição**: ao concluir, nasce a próxima ocorrência (a concluída fica no histórico);
  desmarcar desfaz. Mensal no dia 31 continua no 31 depois de fevereiro. Concluir uma
  diária atrasada não cria outra já atrasada.
- **Visões**: Hoje (atrasadas com "Mover para hoje", checklist do dia com progresso, sem
  data), Semana (dom–sáb, navegável, "+" por dia) e Mês (calendário com marcação dos dias
  com pendências).
- **Listas personalizadas** com cor; filtro por lista em todas as visões. Excluir a lista
  não apaga as tarefas.
- **Início → Meu Dia**: tarefas de hoje (até 5), atrasadas e progresso.
- **Sincronização**: `tasks` e `task_lists` no Supabase; uma alteração feita durante o
  envio não se perde. Migração `20261204000000_planner_tarefas.sql` + 12 testes de segurança.

### Resultados
`tsc -b` ok · `oxlint` 0 avisos · `vitest` 109/109 · `test:db` 52/52 · `vite build` ok.
Conferido na tela (celular e computador, escuro e claro), sem rolagem lateral.

### Limitações (2ª parte da Etapa 6)
- Hábitos, rotinas e notas avulsas.
- Reordenar arrastando (hoje a ordem é data → horário → prioridade).
- Histórico de produtividade além do progresso de cada visão.
- **Lembretes** precisam de notificações reais: chegam na Etapa 9 (nada é simulado).
- Ao ligar o Supabase: rodar as **5** migrações, na ordem do nome.

## Etapa 5 (2ª parte): pagamento de fatura, transferências e histórico ✅ no código (03/12/2026)

### Implementado
- **Pagar fatura** (página do cartão → "Registrar pagamento"): valor (total ou parcial),
  data e conta usada. A fatura fica "Paga" quando quitada; o limite é liberado e a conta
  perde o valor. **Não conta como despesa** (as compras já foram contadas).
- Faturas fechadas sem pagamento agora aparecem como **"Vencida"**, com aviso, e continuam
  ocupando o limite (antes, faturas vencidas contavam como pagas).
- **Transferir entre contas** (Finanças → "Transferir entre contas", com 2+ contas): muda o
  saldo das duas contas e não muda o saldo total nem entradas/despesas.
- Transferências e pagamentos aparecem no extrato (com filtro próprio), no CSV, na lista
  de transações e no bloco "Transferências e faturas pagas" do fechamento. Podem ser
  corrigidos (valor e data) ou excluídos.
- **Histórico mensal**: com conta, o retrato de cada mês fechado (últimos 12) é guardado em
  `monthly_reports`; só reenvia se algo daquele mês mudar.
- Banco: `supabase/migrations/20261203030000_pagamentos_e_transferencias.sql` + 11 testes de
  segurança novos.

### Resultados
`tsc -b` ok · `oxlint` 0 avisos · `vitest` 82/82 · `test:db` 42/42 · `vite build` ok.
Fluxo conferido na tela: transferir, pagar fatura, fatura quitada, fechamento.

### Limitações
- Estorno (`refund`) e conciliação com transações importadas dos bancos ficam para a
  Etapa 11 (importação bancária).
- Ao ligar o Supabase: rodar as **4** migrações, na ordem do nome.

## Etapa 5 (1ª parte): fechamento do mês e faturas 🟡 (03/12/2026)

### Implementado
- **Fechamento do mês** (`/financas/fechamento`, atalho "Relatórios" do Início e link em
  Finanças), navegável mês a mês, com:
  - saldo do mês, entradas, despesas e economia alcançada (% das entradas);
  - comparativo com o mês anterior; evolução dos gastos (6 meses);
  - gastos por categoria, por estabelecimento e por forma de pagamento;
  - maiores despesas, assinaturas, despesas recorrentes (mesmo estabelecimento em 3 dos
    últimos 4 meses) e compras parceladas (quanto falta);
  - metas financeiras: aviso honesto de que chegam na Etapa 8.
  - O mês atual aparece como **parcial**; nos 7 primeiros dias do mês, o Início avisa
    "O fechamento de novembro está pronto".
- **Extrato** por data, com filtros por categoria, conta/cartão e tipo.
- **Exportação**: CSV para Excel/Planilhas (";", vírgula decimal, acentos, proteção contra
  fórmulas) e PDF pela impressão do navegador ("Salvar como PDF"), sempre em fundo branco.
- **Faturas do cartão pelo ciclo** (`/financas/cartao/:id`): fatura aberta, fechadas a
  vencer, vencidas e próximas; total, fechamento, vencimento, compras (com a data da compra)
  e limite disponível. Cada fatura leva o nome do mês do vencimento, como fazem os bancos.
- Correções: "Academia 99" caía em Transporte (o 99 era lido como o app 99); a categoria
  agora é decidida só pela descrição. Ao trocar de tela, a página começa do topo.

### Arquivos
Novos: `features/report/` (`monthly-report.ts`, `card-statements.ts`, `export-csv.ts`,
`print.ts`, `report-blocks.tsx`, `statement-section.tsx`, `report.test.ts`),
`pages/report-page.tsx`, `pages/card-page.tsx`. Alterados: `app/router.tsx`,
`app-shell.tsx`, `home-page.tsx`, `finances-page.tsx`, `shortcuts.tsx`,
`payment-methods-section.tsx`, `parse-entry.ts`, `styles/index.css` (impressão).
Nenhuma dependência nova e nenhuma variável de ambiente nova; nenhuma migração nova.

### Resultados
`tsc -b` ok · `oxlint` 0 avisos · `vitest` 78/78 · `test:db` 31/31 · `vite build` ok.
Verificação visual no celular e no computador; CSV e PDF gerados e conferidos.

### Limitações (2ª parte da Etapa 5)
- ~~Pagamento de fatura~~: feito na 2ª parte.
- O fechamento é calculado na hora a partir dos lançamentos; guardar um retrato de cada
  mês no banco (`monthly_reports`) e a conciliação com transações importadas dos bancos
  (Etapa 11) ficam para depois.
- Transferências entre contas ainda não existem (por isso não aparecem como receita/despesa).

## Etapa 4 (2ª parte): contas e cartões 🟡 (03/12/2026)

### Implementado
- **Contas**: conta corrente, poupança, carteira e dinheiro, com saldo atual (aceita
  negativo, cheque especial). O saldo de cada conta = saldo informado + entradas − saídas
  registradas nela. O "Saldo disponível" do Início passa a somar os saldos das contas.
- **Cartões de crédito**: limite (opcional), dia de fechamento, dia de vencimento e conta que
  paga a fatura (opcional).
  - Fatura atual com datas de fechamento e vencimento, fatura fechada a vencer, parcelas das
    próximas faturas e **limite disponível** com barra.
  - Regra: compras no dia do fechamento ou depois entram na fatura seguinte; dia 31 em mês
    curto vira o último dia; vencimento antes do fechamento cai no mês seguinte.
- **Forma de pagamento no lançamento**:
  - o texto é entendido: "Uber 32,50 no crédito", "Mercado 120 no débito", "Feira 30 em
    dinheiro", "Padaria 12 no pix", "Geladeira 3000 em 10x no Nubank" (pelo nome cadastrado,
    sem acento);
  - com vários cartões, "no crédito" usa o último cartão usado;
  - chip para trocar; o LUME lembra a última forma usada (despesas);
  - o chip do cartão mostra quando vence a fatura daquela compra.
- Edição do lançamento ganhou "Pago com" / "Recebido em"; a lista mostra a conta/cartão.
- Excluir conta/cartão pede confirmação; os lançamentos continuam, só sem o vínculo.
- **Banco**: `supabase/migrations/20261203020000_contas_e_cartoes.sql` (tabela `cards`, RLS,
  `transactions.card_id`, check "conta OU cartão", gatilhos que impedem usar conta/cartão de
  outra pessoa). Sincronização de contas e cartões (o id nasce no aparelho; reenviar não
  duplica).
- Correções: a tela de Finanças não estoura mais a largura no celular; a legenda da rosca
  fica legível no computador; "geladeira", "fogão", "TV", "sofá" etc. caem em Compras.

### Arquivos
Novos: `features/finance/accounts-store.ts`, `card-cycle.ts`, `money-input.ts`,
`payment-methods.ts`, `payment-method-editor.tsx`, `payment-methods-section.tsx`,
`accounts.test.ts`, `supabase/migrations/20261203020000_contas_e_cartoes.sql`.
Alterados: `parse-entry.ts`, `quick-entry.tsx`, `transaction-editor.tsx`,
`transaction-row.tsx`, `transactions-store.ts`, `selectors.ts`, `spending-donut.tsx`,
`components/ui/field.tsx`, `pages/finances-page.tsx`, `pages/home-page.tsx`,
`features/sync/*`, `supabase/tests/rls.test.sql`, docs.

### Como testar
Finanças → "Contas e cartões" → Adicionar. Depois lance "Uber 32,50 no crédito".
`npm test` (app) e `npm run test:db` (segurança do banco, precisa de PostgreSQL).

### Resultados
`tsc -b` ok · `oxlint` 0 avisos · `vitest` 73/73 · `test:db` 31/31 · `vite build` ok.
Verificação visual no celular (390 px) e no computador (1280 px), sem erros no console.

### Limitações
- Pagamento de fatura ainda não existe (Etapa 5): faturas já vencidas contam como pagas no
  limite disponível.
- Quem usar o app sem conta e depois entrar pode ficar com duas "Carteira" (a do aparelho e a
  criada automaticamente na conta); basta excluir uma.
- Ao ligar o Supabase: rodar as **3** migrações, na ordem do nome.

## Etapa 4 (1ª parte): lançamento rápido completo 🟡 (03/12/2026)

### O que mudou
- **Interpretador** (`features/finance/parse-entry.ts`), sem IA, cobre todos os exemplos da
  especificação: "Mc Donalds - 80 reais" (vira **McDonald's**, Alimentação), "Uber 32,50",
  "Mercado 245 reais", "Recebi 1800 salário", "Netflix 39,90" (Assinaturas), "Farmácia 56,90",
  "Cinema 65 reais", "Restaurante 120 ontem" (data de ontem) e "Notebook 3x de 200 reais"
  (3 parcelas de R$ 200).
  - **Datas**: hoje, ontem, anteontem, "28/11", "dia 5".
  - **Parcelas**: "3x de 200" (valor da parcela) e "1000 em 3x" (total dividido sem perder
    centavos: 333,34 + 333,33 + 333,33).
  - **Só pergunta quando há dúvida de verdade**: "Pizza 2 sabores 60" mostra "Qual é o valor?
    R$ 2,00 / R$ 60,00". Com "reais" ou "R$", não pergunta.
- **Categorias da especificação**: entram Assinaturas, Viagens e Contas (13 no total).
- **Parcelas**: cada parcela cai no seu mês (31/01 → 28/02 → 31/03). O saldo de hoje não
  conta parcelas futuras. A lista mostra "1/3", "2/3"…
- **Editar depois**: tocar num lançamento abre a edição (descrição, valor, tipo, categoria,
  data) e permite excluir a parcela ou todas.
- **Desfazer e Editar** logo após lançar.
- **Aprende com as correções**: se você troca a categoria (no lançamento ou na edição), o
  mesmo estabelecimento já vem com a categoria certa nas próximas vezes. Com conta, isso
  vai para `category_rules` e vale em todos os aparelhos.
- **Banco** (`supabase/migrations/20261203010000_lancamento_rapido.sql`): parcelas,
  `category_rules` com RLS e as 3 categorias novas. Edições sobem para o banco sem duplicar.

### Resultados
- `tsc -b`: sem erros · `oxlint`: 0 avisos · `vitest`: 58/58 · `npm run test:db`: 23/23 · build ok.
- Capturas em 390×844: parcelas, pergunta de valor e tela de edição.

### Falta nesta etapa
- **Contas e cartões** (limite, fechamento, vencimento) e escolher o meio de pagamento no
  lançamento. Próxima rodada.

## Etapa 2: contas e banco 🟡 código pronto, falta ligar Supabase e Vercel (03/12/2026)

### O que foi feito
- **Banco** (`supabase/migrations/20261203000000_fundacao.sql`): `profiles`, `user_preferences`,
  `categories` (10 padrão), `accounts` e `transactions`. Dinheiro em centavos (`bigint`),
  `unique (user_id, client_id)` contra duplicidade, exclusão lógica, `updated_at` automático.
  Ao criar a conta, o banco cria perfil, preferências e a conta "Carteira".
- **Segurança (RLS)**: cada pessoa só lê e altera o que é dela; quem não entrou não lê nada;
  um lançamento não pode apontar para a conta/categoria de outra pessoa.
- **Telas**: Entrar, Criar conta, Esqueci minha senha e Nova senha.
  Mensagens de erro em português. A abertura passa a levar ao cadastro/login.
- **Sincronização**: tema, modo e nome vêm da conta; lançamentos sobem e descem entre aparelhos.
  Sem internet, ficam numa fila e sobem depois, sem duplicar. Ao sair, os dados saem do aparelho.
- **Continuar com o Google** nas telas de Entrar e Criar conta. Usa o login do Google do
  Supabase; enquanto não estiver ativado lá, avisa que ainda não está disponível.
- **Perfil**: cartão "Sua conta" com o e-mail, o estado da sincronização e "Sair da conta".
- **Publicação**: `apps/web/vercel.json` (rotas do app + cabeçalhos de segurança) e
  `apps/web/.env.example`. CI no GitHub (`.github/workflows/ci.yml`): tipos, lint, testes,
  build e migrations + RLS num PostgreSQL de verdade.
- **Guia passo a passo**: [`07-contas-e-deploy.md`](07-contas-e-deploy.md).

### Sem as chaves, nada quebra
Sem `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`, o app continua só neste aparelho, como antes.

### Resultados
- `tsc -b`: sem erros · `oxlint`: 0 avisos · `vitest`: 39/39 (inclui sincronização e fluxo
  com contas simulado) · `npm run test:db`: 18/18 testes de RLS no PostgreSQL 16 · build ok.
- Capturas da tela de login/cadastro em 390×844 e 1440×900.

### Ficou para depois (de propósito)
- `apps/api` (Hono): ainda não há regra que precise de servidor próprio; o banco com RLS
  cobre a Etapa 2. Entra com o assistente (Etapa 10) e a integração bancária (Etapa 11),
  que usam chaves secretas.
- Teste de login de ponta a ponta contra o Supabase real: depende do projeto criado.

## Etapa 1.8: identidade aprovada levada ao app inteiro ✅ (03/12/2026)

Depois da aprovação da abertura ("perfeito"), a mesma identidade foi aplicada a todas as telas.

### O que mudou
- **Cores centralizadas** (`styles/index.css`, `theme.css`, `gradients.css`): fundo #09090D,
  superfícies #100D18 / #17151F / #24202E, texto secundário #AAA4B5. O tema Roxo usa
  #8B2CF5 → #A855F7 → #C9A7FF → #E83EAA → #FF795F. Os outros 6 temas e o modo claro seguem
  as mesmas variáveis; nenhum componente tem cor solta.
- **Navegação**: barra inferior no celular/tablet (Início · Planner · [+] · Agenda · Perfil) e
  **barra lateral** no computador, com logo e botão "Lançar".
- **Fundo**: ondas SVG discretas (`LumeBackground variant="ambient"`) atrás de todas as telas
  do modo escuro.
- **Início**: saudação, cartão de saldo, **lançamento rápido** ("Mc Donalds - 80 reais"),
  atalhos, últimas transações, Meu Dia, compromissos, metas e sugestões. No computador, duas
  colunas.
- **Finanças**: Mensal / Anual / **Personalizado** (com datas de/até), rosca por categoria com
  valores, entradas do período, lançamento e lista com exclusão.
- **Agenda**: calendário no novo estilo + cartão "Próximos eventos".
- **Planner, Metas, Perfil, Configuração inicial**: novos estilos e tamanhos de texto.
- **Ação rápida [+]**: "Registrar despesa" e "Registrar entrada" já funcionam; as outras ações
  continuam desabilitadas com a etapa em que chegam.
- **/demo** (só em desenvolvimento/prévia) agora usa os componentes reais com valores de exemplo.
- Removidos componentes antigos sem uso (`silk-waves`, `flowing-lines`, `brand-backdrop`,
  `lume-wordmark`, `preview-parts`).

### Dados reais, sem conta ainda
- Os lançamentos ficam **salvos neste aparelho** (`lume.transactions.v1`) até a Etapa 2.
  Cada um já tem um id (UUID) para ser sincronizado com o banco depois.
- Valores sempre em **centavos inteiros**; percentuais por categoria somam 100 sem arredondar
  com float.
- Saldo, gráfico, tendência e sugestões são calculados dos lançamentos. Sem lançamentos,
  aparecem estados vazios (nada de valores inventados).

### Resultados
- `tsc -b`: sem erros · `oxlint`: 0 avisos · `vitest`: 26/26 · `vite build`: ok (sem `/demo`).
- Capturas em 390×844, 768×1024 e 1440×900 (escuro) e 390×844 (claro): Início, Finanças,
  Agenda, Planner e Perfil, com lançamentos feitos pela própria interface. Nenhum erro no console.

## Etapa 1.7: abertura híbrida, com textura da prancha e vetor (opção C) ✅ (03/12/2026)

Pedido: "não está igual, qual a dificuldade??". Foram apresentadas três opções e escolhida a **C**:
textura de luz da própria prancha por baixo, mais camadas vetoriais animadas por cima.

- **Textura** `src/assets/lume-wave-portrait.webp` (1170×1275, cerca de 20 KB):
  - recortada da tela de abertura da prancha;
  - botão, "Entrar", barra de início e cantos do aparelho removidos;
  - ampliada, suavizada e com granulado fino.
  - É gerada de forma reproduzível por `apps/web/scripts/build-wave-texture.py`.
- **Camadas vetoriais por cima:**
  - borda nítida desenhada sobre a curva medida na textura;
  - brilho;
  - reflexo de luz que percorre a borda.
- **Movimento:** textura e borda respiram juntas e têm parallax com o ponteiro, sempre alinhadas.
- A textura entra no SVG em modo "screen": o preto some e não fica emenda.
- Fundo da abertura com o preto medido na prancha (`--lume-black-deep: #020006`).
- Botão sem sombra, como na prancha.
- Ajuste pedido depois ("só sature mais o fundo"): textura gerada com saturação 1,4× (terceiro
  argumento do script; 1 = igual à prancha). A saturação vai direto na imagem, e não num filtro
  CSS, para ficar igual no Safari do iPhone.
- Cores medidas nos mesmos pontos: diferença de 2 a 10 níveis entre app e prancha (ruído de
  compressão).
- Limite conhecido: a prancha só tem a tela em ~240 px de largura, então a luz da onda fica um
  pouco mais suave que numa imagem original em alta resolução. Se a imagem original for enviada,
  basta rodar o script com ela.
- `tsc` ok · `oxlint` ok · `vitest` 20/20 · build ok.

## Etapa 1.6: abertura do app idêntica à prancha ✅ (03/12/2026)

Pedido: "quero nosso app exatamente como na primeira imagem" (a tela de abertura da prancha).

- A abertura real (`/bem-vindo`) passou a usar a nova identidade, com o componente único
  `features/welcome/welcome-hero.tsx`. A demonstração `/demo` usa o mesmo componente.
- Posições medidas na referência, em fração da altura da tela:

| Elemento | Medida na prancha |
| --- | --- |
| Estrela | começa em 20% da altura; 30% da largura |
| "LUME" | começa em 35,6% da altura; 50% da largura |
| Slogan | começa em 45% da altura; 69% da largura |
| Borda da onda | 72% à esquerda → vale de 71% no meio → 62% à direita |
| Botão "Começar" | de 79% a 86% da altura; 77% da largura; degradê #8927F1 → #F73F93 |
| "Entrar" | em ~91% da altura, lilás-rosado |

- Cena "retrato" das ondas refeita com essas medidas:
  - faixa iluminada estreita sob a borda (lilás apagado → roxo → rosa → coral);
  - véu de trás em névoa, sem fio visível;
  - dobra escura logo abaixo.
- Removidos os desfoques de áreas grandes, que geravam faixas em blocos no fundo.
- Mantida a decisão anterior de **não** ter a onda roxa no topo (pedido da Etapa 1.4), mesmo
  que a prancha mostre um arco escuro discreto ali.
- Teste da abertura ajustado: retrato e paisagem coexistem no DOM e o CSS mostra uma das duas.
- `tsc` ok · `oxlint` ok · `vitest` 20/20 · build ok · capturas em 390×844, 375×667, 768×1024 e
  1440×900 sem erros.
- Próximo passo após aprovação: levar a identidade ao Início e às demais telas.

## Etapa 1.5: tela de demonstração da nova identidade ⏳ aguardando aprovação (03/12/2026)

Pedido: reproduzir fielmente a linguagem visual da prancha
([`07-prancha-identidade.webp`](conversa/referencias/07-prancha-identidade.webp)). O primeiro passo
é **uma única tela de demonstração**; a identidade só vai para o resto do app depois de aprovada.

- **Rota `/demo`.** Existe só em desenvolvimento ou com `VITE_DESIGN_PREVIEW=true`, porque usa
  valores de exemplo e não pode ir para produção. O build normal não a inclui.
- **Componentes visuais** (`src/components/visual/`):
  - `LumeBackground`: preto, brilhos, ondas e parallax com o ponteiro.
  - `LumeWaves`: ondas em SVG.
  - `LumeGlow`: brilho difuso que respira.
  - `LumeLogo`: símbolo + "LUME." + slogan, empilhado ou em linha.
  - `LumeSurface`: cartões plain, raised, feature e event.
  - `LumeButton`.
- **Ondas** em SVG com curvas Bézier (Catmull-Rom → cúbicas). Cada camada tem:
  - gradiente próprio de múltiplos pontos;
  - máscara de transparência e `feGaussianBlur` localizado;
  - borda iluminada (traço em gradiente + cópia desfocada);
  - respiração lenta (morph SMIL entre poses) e parallax por profundidade.
- **Cenas das ondas:**
  - retrato: celular e tablet em pé;
  - paisagem: a faixa desce pela lateral e corre pela base, como no fundo da prancha;
  - ambiente: dobra discreta na base, para telas com conteúdo.
- Tudo para com `prefers-reduced-motion`.
- **Tokens** em `src/styles/theme.css` (paleta oficial, tipografia, raios, sombras, cores de
  gráfico), `gradients.css` e `animations.css`. Inter é a família única da interface; Outfit
  fica só no logotipo.
- **Lançamento rápido:** `features/finance/parse-entry.ts` entende "Mc Donalds - 80 reais" (valor
  em centavos inteiros, tipo e categoria). Tem 6 testes. Na prévia nada é salvo.
- **Validação visual** em 390×844, 768×1024 e 1440×900, comparando com a prancha. Corrigido:
  - onda do computador saturada e grande demais (refeita escura, só a borda brilha);
  - onda de fundo atrás do gráfico no celular (altura fixa);
  - roxo forte sob a crista no celular e no tablet;
  - botão sobre a borda da onda;
  - legenda esticada no tablet.
- O app (abertura, Início etc.) **ainda não foi alterado**: aguarda aprovação da demonstração.
- Resultados: `tsc` ok · `oxlint` ok · `vitest` 20/20 · build ok · sem rolagem horizontal e sem
  erros no console nas três resoluções.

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
