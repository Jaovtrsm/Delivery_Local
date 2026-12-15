# Evidências e roteiro de aceite · 14/12/2026

## Complemento de 15/12/2026 · RF10

João relatou RF16 em 27/27 e RF20 em 14/14 com Gmail na versão cd1367d. RF10 ficou em **15/18**. A aprovação chegou, mas a tentativa de rejeição terminou em `failed` após 5,232 s. O tempo não identifica a causa.

O executor confirmou 50/50 antes da edição e 67/67 depois, com 17 novos casos em `node --test tests/mail.test.mjs`. O transporte substituto simula os erros em cópias descartáveis da API. Tipos e build pelo runner passaram. O build padrão teve acesso negado ao diretório ancestral e a auditoria não obteve resposta do registro npm. Sem envio externo pelo executor.

Para concluir o RF10, o responsável deve usar uma base isolada, dois solicitantes de teste e um destinatário autorizado com a [configuração SMTP](../../README.md#notificações-e-smtp).

- [ ] Rejeitar com motivo sintético e marcar o aviso como lido de imediato. Após novo login, conferir motivo, leitura e isolamento do outro solicitante.
- [ ] Confirmar uma única mensagem de rejeição recebida, com Pertô, motivo e instruções de correção e reenvio. Conferir spam e o resultado final em `mail_attempts`.
- [ ] Corrigir e reenviar o cadastro, aprovar e confirmar um novo aviso e um único e-mail de aprovação. Conferir que há uma decisão, um aviso e um registro de envio por revisão decidida.
- [ ] Repetir os itens pendentes do roteiro original e registrar versão, horários, resultado e eventual categoria de falha, sem dados pessoais ou segredos.

## Histórico de 14/12/2026

### Verificações do executor

Fase 7 fechada com 50 testes aprovados, zero falhas, cancelados, ignorados ou pendentes. Inclui dois novos testes de escuta e backup operacional com WAL. O teste HTTP com dist está em [implantação](../IMPLANTACAO.md). TypeScript e Vite com runner aprovados. O bloqueio do build padrão persistiu.

### Evolução até a Fase 6

Windows PowerShell, Node 26.13.1, npm 11.20.0, SQLite 3.54.1. Instalação isolada pelo lock e cache, 75 pacotes. Testes via npm.cmd test com API em loopback, usuários sintéticos, bancos descartáveis e IPC. O conjunto cresceu de 34 para 40, 41, 45 e 48 testes. Bateria da Fase 6 após inclusão dos contratos com 48 aprovados, zero falhas, cancelados, ignorados ou pendentes. npm.cmd run typecheck passou. npm.cmd run build parou ao carregar vite.config.ts no esbuild por acesso negado ao ancestral. node node_modules/vite/bin/vite.js build --configLoader runner passou. Os ensaios não medem carga, disponibilidade ou entrega externa.

|Grupo|Como repetir|
|---|---|
|Sessão e exposição de dados|node --test tests/auth.test.mjs tests/security.test.mjs tests/privacy.test.mjs|
|Cadastro de loja, administração e recuperação|node --test tests/platform.test.mjs|
|Compra, análise de cancelamento e concorrência|node --test tests/orders.test.mjs|
|Esquema, WAL, bloqueio, backup, erros e reexecução|node --test tests/migrations.test.mjs|
|OpenAPI, Postman e HTTP de documentação|node --test tests/contracts.test.mjs|

V1 base, V2 eventos e recusa, V3 sessões, V4 endereços, V5 principal, V6 solicitações e decisões, V7 notificações e tentativas, V8 recuperação, V9 análise de cancelamento. Banco novo verificado e migrações de bases sintéticas legadas, V4 e V8. O [DDL](../diagramas/schema.sql) foi extraído sem registros. [Matriz por RF](MATRIZ_RF.md) e [operações](ROTAS.md).

Revisão de segurança por inspeção e testes de regressão. SQL parametrizado, nomes de tabelas controlados internamente, vinculação de loja, projeções de resposta, revogação, hash de tokens, cache privado desabilitado, origem nas escritas e logs sem conteúdo de mensagem. Produção nova sem seeds. Permanecem contadores em memória por processo, concentração de IP atrás do proxy, risco de enumeração no cadastro duplicado, custo do scrypt a reavaliar antes de uso público, tentativas de envio sem fila durável, ausência de auditoria atual de dependências e políticas institucionais de retenção e incidentes a definir. A configuração local não demonstra conformidade com a LGPD.

## Homologação relatada por João

- Fase 1, 10/10 em descoberta, autenticação, sacola, compra, operação, andamento, recusa e responsividade.
- Fase 2, 21/21 em banco e autenticação (6), privacidade e endereços (5), pedidos (7) e interface (3).
- Fase 3, 42/42 sem observações em administração, solicitações, avisos internos, regressão comercial, responsividade, teclado e validações. João também informou 34 testes e build padrão aprovados na versão anterior.

Não houve nova homologação manual. Chrome e Edge headless falharam ao inicializar perfis no executor. Os PNG de figma-reference são referências do protótipo.

## Checklist final em ambiente isolado

Usar clone descartável sem data/ anterior, contas fictícias e sessões em perfis de navegador independentes. Registrar versão, largura, resultado e eventual desvio sem incluir dados pessoais ou segredos.

- [ ] Iniciar conforme README. Conferir saúde, criação do principal, negação da duplicata, criação de administrador comum pelo principal e negativa pelo comum.
- [ ] Cadastrar loja fictícia. Entrar como solicitante, editar e conferir que não opera. Rejeitar sem motivo e depois com motivo. Conferir histórico, corrigir, reenviar, aprovar, entrar novamente e abrir a loja. Conferir avisos e leitura após reinício.
- [ ] Criar e editar produto, pausar, confirmar ausência no catálogo, reativar. Conferir que outra loja não opera o item.
- [ ] Explorar, buscar e filtrar. Somar, editar, remover, desistir da troca de loja e confirmar a troca. Verificar loja fechada e alteração de valor antes de confirmar.
- [ ] Cadastrar cliente, sair e entrar. Selecionar endereço e comprar em cada modalidade. Alterar endereço e arquivar produto. Conferir cópias históricas. Trocar de conta em duas abas e conferir isolamento.
- [ ] Usar pedidos diferentes para cancelamento imediato, recusa inicial, aceite e negativa no preparo. Conferir os dois históricos, ações, autor e horário. Após negativa, solicitar novamente. Despachar com análise pendente e confirmar contato direto. Entregar e verificar que não há ação de cancelamento.
- [ ] Repetir atualizações simultâneas e conferir conflito sem duplicação. Testar queda da API, retorno, link direto, expiração e reinício.
- [ ] Conferir 360, 390, 430, 768 e 1280 px, zoom 200%, teclado, foco, Escape, retorno do foco, contraste, mensagens, campos longos e ausência de rolagem horizontal.
- [ ] RF20 em captura privada de teste. Solicitar para conta existente e inexistente, abrir apenas o link mais novo, comparar senhas, conferir uso único, expiração, sessões anteriores e novo login. Sem transporte privado, executar o teste IPC e manter o aceite manual pendente.
- [ ] Em rede autorizada, repetir em Node 24, npm audit, build padrão, Swagger UI e importação local do Postman. Entrega SMTP real exige configuração e destinatário confirmados separadamente.
