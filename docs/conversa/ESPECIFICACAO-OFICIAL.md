# PROJETO LUME — PERSONAL LIFE ASSISTANT

_Especificação oficial de produto e desenvolvimento, conforme enviada pela responsável pelo
produto em 03/12/2026. Texto preservado na íntegra._

> **Ajuste posterior da responsável:** "o layout ignore o do prompt e use o da imagem que
> enviei de referência". O **layout** segue as imagens em [`referencias/`](referencias/). Todo o
> resto desta especificação continua valendo.

---

Atue como um engenheiro de software sênior, arquiteto de sistemas, desenvolvedor full-stack, especialista em UX/UI e engenheiro de integração com inteligência artificial.

Sua missão é projetar e desenvolver o LUME, uma plataforma de organização pessoal e financeira que funcione como um verdadeiro assistente pessoal inteligente.

O LUME não é apenas um aplicativo financeiro ou um planner. É uma central inteligente que reúne finanças, tarefas, agenda, hábitos, metas, projetos e planejamento pessoal.

- Nome oficial: LUME.
- Conceito: Personal Life Assistant.
- Slogan: Sua vida, em harmonia.
- Proposta: Finanças, planos e rotina. Tudo conectado.

Não quero apenas um dashboard bonito ou um protótipo visual. Quero um produto funcional, com banco de dados, autenticação, regras de negócio, responsividade, segurança e arquitetura preparada para crescer.

Antes de começar, analise cuidadosamente todo o projeto existente, seus arquivos, dependências e estrutura. Não sobrescreva arquivos ou funcionalidades existentes sem compreender sua finalidade.

## 1. VISÃO DO PRODUTO

O LUME deverá permitir que o usuário organize sua vida em um único lugar.

Principais objetivos:

- Organizar a rotina.
- Gerenciar tarefas diárias, semanais e mensais.
- Registrar gastos rapidamente.
- Acompanhar entradas e saídas financeiras.
- Visualizar relatórios financeiros mensais.
- Receber alertas de contas e compromissos.
- Planejar viagens, compras e projetos.
- Criar metas financeiras e pessoais.
- Receber sugestões de organização e economia.
- Interagir com um assistente pessoal por texto e voz.
- Ter uma visão clara da própria vida financeira e pessoal.

O princípio mais importante:
Apesar de possuir diversas funcionalidades, o LUME precisa ser extremamente simples e intuitivo.
Evite excesso de telas, formulários longos, informações desnecessárias e navegação complicada.
O usuário deve conseguir realizar tarefas comuns em poucos segundos.
O aplicativo deve transmitir a sensação de que existe um assistente ajudando a organizar sua vida.

## 2. PLATAFORMAS

O LUME deverá funcionar em:

- Android.
- iOS.
- Computadores.

Não pretendo publicar o aplicativo na Google Play Store ou Apple App Store.
Desenvolver inicialmente como Progressive Web App (PWA), instalável pela tela inicial do celular.

Requisitos:

- Interface responsiva.
- Experiência semelhante à de um aplicativo nativo.
- Ícone próprio.
- Tela de abertura personalizada.
- Navegação otimizada para celular.
- Funcionamento offline para funcionalidades compatíveis.
- Sincronização dos dados entre dispositivos.
- Notificações push quando suportadas.
- Possibilidade de instalação pelo navegador.

Não desenvolver versões independentes para Android e iOS nesta primeira etapa.

## 3. IDENTIDADE VISUAL DO LUME

A identidade visual principal será roxo e preto.

Paleta original:

- Preto: #09090D
- Grafite: #17151F
- Roxo principal: #8B5CF6
- Roxo claro: #A78BFA
- Branco: #FFFFFF

Criar uma identidade visual sofisticada, minimalista e moderna.
O usuário deverá poder personalizar o tema.

Temas disponíveis:

1. Roxo.
2. Rosa.
3. Azul.
4. Verde.
5. Amarelo.
6. Laranja.
7. Preto e branco.

Implementar também modo claro e escuro.
A troca de tema deverá atualizar todos os componentes da interface, incluindo botões, gráficos, ícones, indicadores e elementos selecionados.
Guardar a preferência de cada usuário.

Design desejado:

- Moderno.
- Minimalista.
- Sofisticado.
- Elegante.
- Interface limpa.
- Cantos arredondados.
- Ícones consistentes.
- Animações sutis.
- Tipografia legível.
- Excelente experiência mobile.

Evitar excesso de cards, sombras e informações na tela inicial.
Criar uma marca tipográfica para o LUME, utilizando o nome em uma composição visual elegante.
Não utilizar a identidade visual antiga da B&B.

## 4. NAVEGAÇÃO PRINCIPAL

> ⚠️ Substituído pelo layout das imagens de referência (ver nota no topo).

Organizar a navegação em seis áreas:

1. Início.
2. Planner.
3. Agenda.
4. Finanças.
5. Metas.
6. Perfil.

Adicionar um botão central de ação rápida, acessível em todas as áreas principais.
Esse botão permitirá:

- Registrar despesa.
- Registrar entrada.
- Criar tarefa.
- Criar compromisso.
- Criar meta.
- Criar projeto.
- Adicionar nota.

A navegação deve ser consistente em todas as telas.

## 5. DASHBOARD — TELA INICIAL

A tela inicial será a central de organização do usuário.

Apresentar:

- Saudação personalizada.
- Resumo financeiro.
- Saldo disponível.
- Entradas e saídas do mês.
- Próximas contas.
- Próximos compromissos.
- Tarefas prioritárias.
- Metas em andamento.
- Alertas importantes.
- Resumo da produtividade.
- Sugestões do assistente.

Criar uma seção chamada "Meu Dia".
Ela deverá apresentar uma visão resumida das atividades e responsabilidades do usuário.
Não sobrecarregar a tela. Exibir informações prioritárias e permitir acessar detalhes nas respectivas áreas.
O usuário deverá conseguir registrar um gasto diretamente na tela inicial, sem navegar por várias páginas.

## 6. FINANÇAS — FUNCIONALIDADE PRIORITÁRIA

Este é um dos módulos mais importantes do LUME.
O sistema deve permitir registrar, editar, excluir, consultar e categorizar movimentações financeiras.

### 6.1. Lançamento financeiro instantâneo

Criar um campo de texto acessível diretamente na tela inicial e na área financeira.
O usuário deverá conseguir escrever algo simples, por exemplo:

"Mc Donalds - 80 reais"

O LUME deverá interpretar automaticamente:

- Descrição: McDonald's.
- Valor: R$ 80,00.
- Tipo: despesa.
- Categoria sugerida: alimentação.
- Data: data atual.

Outros exemplos:

- "Uber 32,50"
- "Mercado 245 reais"
- "Recebi 1800 salário"
- "Netflix 39,90"
- "Farmácia 56,90"
- "Cinema 65 reais"
- "Restaurante 120 ontem"
- "Notebook 3x de 200 reais"

O sistema deverá interpretar:

- Valores.
- Datas.
- Estabelecimentos.
- Tipos de movimentação.
- Parcelamentos.
- Categorias.
- Descrições.

Regras:

- Não exigir formulários longos.
- Preencher automaticamente informações reconhecíveis.
- Salvar imediatamente quando a interpretação for suficientemente confiável.
- Permitir desfazer o lançamento.
- Permitir edição posterior.
- Perguntar apenas quando existir ambiguidade importante.
- Exibir confirmação discreta após o registro.

A interpretação de comandos simples deverá funcionar por regras determinísticas, sem depender obrigatoriamente de IA.
Utilizar IA quando necessário para interpretar linguagem natural mais complexa.
Criar uma arquitetura que permita futuramente utilizar comandos por voz.

### 6.2. Categorias

Criar categorias padrão:

- Alimentação.
- Transporte.
- Moradia.
- Saúde.
- Educação.
- Lazer.
- Compras.
- Assinaturas.
- Viagens.
- Contas.
- Outros.

Permitir categorias personalizadas, com ícones e cores.
A categoria deverá ser sugerida automaticamente, mas poderá ser corrigida pelo usuário.
Aprender com as correções do usuário para melhorar futuras classificações.

### 6.3. Tipos de movimentação

Diferenciar:

- Despesas.
- Receitas.
- Transferências entre contas.
- Compras parceladas.
- Pagamentos.
- Estornos.

Não contabilizar transferências próprias como receitas ou despesas.

### 6.4. Contas e cartões

Permitir cadastrar:

- Contas bancárias.
- Carteiras.
- Dinheiro em espécie.
- Cartões de crédito.
- Limites de cartões.
- Datas de fechamento.
- Datas de vencimento.

Controlar compras parceladas e suas parcelas futuras.

## 7. RELATÓRIO FINANCEIRO MENSAL — FATURA INTELIGENTE

O LUME deverá gerar um fechamento financeiro automático ao final de cada mês.
A experiência deverá ser semelhante a uma fatura inteligente, reunindo todas as despesas e receitas registradas.

O relatório deverá apresentar:

- Total de entradas.
- Total de despesas.
- Saldo do período.
- Gastos por categoria.
- Gastos por estabelecimento.
- Gastos por método de pagamento.
- Maiores despesas.
- Assinaturas.
- Despesas recorrentes.
- Compras parceladas.
- Comparativo com o mês anterior.
- Evolução dos gastos.
- Metas financeiras.
- Economia alcançada.

Criar também um extrato detalhado organizado por data.
Permitir filtros por período, categoria, conta e cartão.
Permitir exportação em PDF e CSV.

IMPORTANTE:
O fechamento mensal deverá considerar as movimentações registradas e importadas, sem duplicar despesas.
Implementar mecanismo de identificação e conciliação entre lançamentos manuais e transações importadas dos bancos.

Diferenciar claramente:

- Data da compra.
- Data de pagamento.
- Data de vencimento.
- Data de processamento bancário.

Permitir visualizar compras pelo mês da movimentação e, separadamente, faturas de cartões pelo ciclo de faturamento.
Criar uma tela de fechamento mensal visualmente bonita, clara e fácil de compreender.

## 8. INTELIGÊNCIA FINANCEIRA E DICAS DE ECONOMIA

O LUME deverá analisar os dados financeiros e apresentar sugestões úteis.

Exemplos:

- Identificar categorias com aumento de gastos.
- Comparar despesas com meses anteriores.
- Identificar assinaturas recorrentes.
- Avisar quando o usuário estiver próximo do limite de gastos.
- Sugerir oportunidades de economia.
- Simular quanto poderá economizar.
- Calcular quanto guardar por mês para determinada meta.
- Mostrar despesas futuras previstas.
- Identificar padrões de consumo.
- Ajudar o usuário a estabelecer limites realistas.

Exemplo de análise:

- "Você gastou 22% a mais com alimentação neste mês em comparação ao anterior."
- "Suas assinaturas representam R$ 150 mensais. Confira se todos os serviços continuam sendo utilizados."
- "Se reduzir R$ 100 por mês em despesas não essenciais, poderá acumular R$ 1.200 em um ano."

As recomendações deverão ser baseadas em dados reais do usuário.
Não inventar valores, percentuais ou tendências.
Explicar de onde vieram as sugestões e permitir desativá-las.

## 9. PLANNER

Criar uma área completa de organização pessoal.

Disponibilizar três visualizações:

- Diária.
- Semanal.
- Mensal.

Funcionalidades:

- Criar tarefas.
- Editar e excluir tarefas.
- Definir horários.
- Definir prioridades.
- Marcar como concluídas.
- Criar subtarefas.
- Adicionar observações.
- Configurar lembretes.
- Repetir tarefas.
- Reagendar tarefas pendentes.
- Criar listas personalizadas.

Permitir reorganizar tarefas de maneira intuitiva.
Criar acompanhamento de produtividade.

## 10. CHECKLIST DE TAREFAS

Criar checklists específicos:

- Tarefas de hoje.
- Tarefas da semana.
- Tarefas do mês.

Permitir:

- Marcar tarefas como concluídas.
- Acompanhar progresso.
- Criar subtarefas.
- Definir prioridades.
- Estabelecer prazos.
- Criar tarefas recorrentes.
- Visualizar tarefas atrasadas.
- Reorganizar pendências.

O sistema deverá facilitar a organização do dia sem exigir que o usuário preencha diversos campos.

## 11. HÁBITOS E ROTINAS

Permitir criar hábitos como:

- Beber água.
- Ler.
- Estudar.
- Treinar.
- Dormir em determinado horário.

Permitir configurar frequência, metas e acompanhamento.
Criar histórico de conclusão e sequências de consistência.
Criar rotinas recorrentes, com horários e tarefas associadas.

## 12. AGENDA INTEGRADA

Criar calendário próprio do LUME.

Permitir cadastrar:

- Compromissos.
- Eventos.
- Reuniões.
- Viagens.
- Consultas.
- Datas importantes.
- Lembretes.
- Vencimentos de contas.

Exibir visões diária, semanal e mensal.

Integrar automaticamente:

- Contas cadastradas.
- Tarefas com horário.
- Metas com prazo.
- Eventos dos projetos.

Evitar duplicidade de cadastros.
Preparar arquitetura para integração futura com Google Calendar.

## 13. METAS E PROJETOS

Permitir criar objetivos pessoais e financeiros.

Cada meta poderá ter:

- Nome.
- Descrição.
- Valor desejado, quando aplicável.
- Prazo.
- Progresso.
- Etapas.
- Tarefas relacionadas.
- Orçamento.
- Observações.

Exemplos:

- Viagem.
- Comprar notebook.
- Reserva de emergência.
- Curso.
- Mudança.
- Projeto pessoal.

Permitir simular quanto economizar por semana ou mês para alcançar determinada meta.
Criar projetos com tarefas e subtarefas associadas.

## 14. ASSISTENTE PESSOAL INTELIGENTE

Criar um assistente conversacional integrado ao LUME.

O usuário poderá escrever solicitações como:

- "Organize minha semana."
- "Quanto posso gastar neste fim de semana?"
- "Quais contas vencem nos próximos sete dias?"
- "Quero economizar para uma viagem."
- "Adicione uma tarefa para amanhã às 10h."
- "Quanto gastei com alimentação este mês?"
- "Me ajude a organizar minhas prioridades."
- "Registre Mc Donalds - 80 reais."

O assistente deverá consultar informações reais do usuário e preparar ações nos módulos correspondentes.
Para ações importantes, solicitar confirmação antes de executar.
Não permitir que o modelo de IA acesse diretamente credenciais bancárias ou execute consultas irrestritas ao banco de dados.
Implementar uma camada controlada de serviços e ferramentas com permissões específicas.

## 15. NOTIFICAÇÕES

Criar sistema de notificações para:

- Contas próximas do vencimento.
- Contas atrasadas.
- Compromissos.
- Tarefas.
- Hábitos.
- Metas.
- Limites de gastos.
- Resumo semanal.
- Fechamento mensal.

Permitir personalizar antecedência e frequência dos alertas.

## 16. INTEGRAÇÃO BANCÁRIA — OPEN FINANCE

Preparar integração com um provedor, inicialmente avaliando Pluggy e Belvo.

A integração deverá permitir, conforme a cobertura do fornecedor:

- Conectar instituições financeiras.
- Importar saldos.
- Importar movimentações.
- Consultar contas e cartões autorizados.
- Atualizar informações.
- Categorizar transações.
- Conciliar lançamentos manuais e bancários.

Implementar inicialmente em Sandbox.
Não inventar credenciais, endpoints ou respostas de API.
Não implementar scraping bancário.
Não armazenar senhas bancárias.
O usuário deverá autorizar e poder revogar o compartilhamento.
A primeira versão será de leitura, sem movimentar dinheiro.
Se não houver credenciais do provedor, criar interfaces de integração e mocks claramente identificados, sem apresentar dados fictícios como dados bancários reais.

## 17. ARQUITETURA TÉCNICA

Stack preferencial:

Frontend:

- React.
- TypeScript.
- PWA.
- Tailwind CSS.

Backend:

- Node.js.
- TypeScript.
- API REST organizada por módulos.

Banco:

- PostgreSQL.
- Supabase.

Autenticação:

- Supabase Auth.

Gráficos:

- Recharts.

Notificações:

- Web Push.

IA:

- Integração por API com camada de serviços controlada.

Hospedagem:

- Vercel para frontend.
- Supabase para banco e serviços compatíveis.

Criar arquitetura modular, organizada e escalável.

Separar:

- Componentes.
- Páginas.
- Serviços.
- Hooks.
- Tipos.
- Validações.
- Regras de negócio.
- Integrações.
- Configurações.

Utilizar variáveis de ambiente para credenciais.
Não colocar segredos no frontend.

## 18. BANCO DE DADOS

Planejar entidades para:

- users
- profiles
- user_preferences
- bank_connections
- accounts
- cards
- transactions
- categories
- installments
- bills
- budgets
- monthly_reports
- tasks
- task_subtasks
- task_lists
- habits
- habit_logs
- routines
- calendar_events
- reminders
- goals
- projects
- notes
- notifications
- assistant_conversations

Criar relacionamentos adequados.
Todos os dados pessoais deverão possuir vínculo com seu proprietário.
Implementar Row Level Security no Supabase.
Usar valores monetários em centavos ou tipos decimais apropriados. Nunca utilizar float para cálculos financeiros.
Implementar prevenção de duplicidade de transações.
Considerar fuso horário, recorrência e histórico de alterações.

## 19. SEGURANÇA E QUALIDADE

Implementar:

- Autenticação segura.
- Isolamento dos dados por usuário.
- Validação no backend.
- Proteção de rotas.
- Controle de permissões.
- Tratamento de erros.
- Logs sem exposição de dados sensíveis.
- Backup.
- Testes automatizados.
- Tratamento de falhas de sincronização.

Não considerar uma funcionalidade pronta apenas porque sua tela está implementada.
Ela precisa funcionar de ponta a ponta.

## 20. METODOLOGIA DE DESENVOLVIMENTO

Desenvolva o projeto em etapas.

### ETAPA 1 — AUDITORIA E PLANEJAMENTO

Antes de programar:

1. Analise todos os arquivos existentes.
2. Identifique tecnologias e dependências.
3. Verifique o que já está implementado.
4. Identifique problemas e riscos.
5. Proponha a arquitetura definitiva.
6. Apresente a estrutura de pastas.
7. Defina o modelo inicial do banco.
8. Apresente o plano de implementação.

Não destrua funcionalidades existentes.

### ETAPA 2 — IMPLEMENTAÇÃO

Desenvolva os módulos de forma incremental.

Ordem de prioridade:

1. Fundação e identidade visual do LUME.
2. Autenticação e banco de dados.
3. Dashboard.
4. Lançamento financeiro rápido.
5. Relatórios mensais.
6. Planner.
7. Agenda.
8. Metas e projetos.
9. Notificações.
10. Assistente inteligente.
11. Integração bancária.
12. Testes finais.

### ETAPA 3 — TESTES

Testar:

- Cadastro e login.
- Registro e edição de despesas.
- Interpretação de comandos rápidos.
- Categorização.
- Relatórios mensais.
- Parcelamentos.
- Prevenção de duplicidade.
- Tarefas e compromissos.
- Notificações.
- Sincronização.
- Temas.
- Responsividade.
- Segurança.

### ETAPA 4 — ENTREGA

Ao concluir cada módulo:

- Informar o que foi implementado.
- Informar quais arquivos foram criados ou alterados.
- Explicar como testar.
- Informar dependências e variáveis de ambiente.
- Documentar limitações.
- Apresentar resultados dos testes.

Manter um arquivo de documentação atualizado com o progresso.

## 21. REGRAS IMPORTANTES

1. Não criar funcionalidades fictícias apresentadas como reais.
2. Não utilizar dados de exemplo em produção.
3. Não substituir funcionalidades reais por botões sem ação.
4. Não deixar formulários desnecessariamente longos.
5. Não alterar a identidade visual sem necessidade.
6. Não instalar dependências sem avaliar sua necessidade.
7. Não sobrescrever configurações existentes sem justificativa.
8. Não expor chaves ou credenciais.
9. Não fazer toda a aplicação em um único componente.
10. Não sacrificar segurança em favor de velocidade.
11. Priorizar experiência mobile.
12. Garantir funcionamento também em computadores.
13. Documentar decisões técnicas.
14. Desenvolver e testar cada módulo antes de avançar.
15. Utilizar exclusivamente a identidade e o nome LUME em todas as telas, arquivos de documentação e elementos novos do produto.
16. Não utilizar referências à antiga marca B&B na nova interface.

## 22. OBJETIVO FINAL

Entregar o LUME como um assistente pessoal completo, instalável em Android e iOS por PWA, acessível também pelo computador.

A aplicação deverá reunir:

- Planejamento pessoal.
- Tarefas.
- Checklist diário, semanal e mensal.
- Agenda integrada.
- Hábitos e rotinas.
- Metas.
- Projetos.
- Controle financeiro.
- Relatórios mensais inteligentes.
- Dicas de economia.
- Notificações.
- Assistente pessoal por IA.
- Integração bancária preparada para Open Finance.

O principal diferencial deverá ser a facilidade de utilização.

O usuário deve conseguir abrir o LUME, escrever:

"Mc Donalds - 80 reais"

E registrar sua despesa em segundos.

No final do mês, deverá receber um relatório completo, semelhante a uma fatura, com seus gastos organizados, gráficos, comparativos e sugestões para melhorar sua vida financeira.

O LUME deve ser um produto funcional, seguro, intuitivo e preparado para evoluir.

Não comece implementando tudo de uma vez. Primeiro audite o projeto, apresente o planejamento técnico e inicie a primeira etapa de implementação.
