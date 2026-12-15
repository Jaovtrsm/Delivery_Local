# Pertô — entregas locais

Plataforma web responsiva para clientes e pequenos estabelecimentos. A interface mantém a identidade, componentes, telas e dados de demonstração existentes na base do projeto; os fluxos de conta, catálogo, pedidos e gestão do estabelecimento usam uma API REST local.

Projeto original de João Victor da Silva Mineiro. Bruno Jeronimo do Nascimento contribuiu com a API, SQLite, integração do cliente e painel do lojista. A consolidação preserva os dois históricos Git.

## Requisitos

- Node.js 24 é o alvo com node:sqlite. Validação executada provisoriamente no 26.13.1, ainda sem validação no 24.
- npm com package-lock.json.

## Instalação e consulta da entrega

O código consolidado está em `integration/perto-mvp`. Use o diretório já integrado ou um clone da branch quando disponível no remoto. O comando abaixo permite conferir a entrega em outra pasta local vazia, sem transportar a base.

```powershell
git clone --no-local --branch integration/perto-mvp . ../perto-verificacao
Set-Location ../perto-verificacao
npm.cmd ci
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
npm.cmd run dev:full
```

Acesse [início](http://127.0.0.1:5173/), [saúde](http://127.0.0.1:3001/api/health), [loja](http://127.0.0.1:5173/lojista/entrar), [solicitação](http://127.0.0.1:5173/estabelecimento), [administração](http://127.0.0.1:5173/admin) e [recuperação](http://127.0.0.1:5173/recuperar-senha). Use contextos de navegador separados para perfis simultâneos. Encerre com Ctrl+C.

### Documentação da API

Execute `npm.cmd run docs` em terminal separado e abra [consulta local](http://127.0.0.1:8081/). A página funciona offline em modo de leitura e não integra o servidor de produção. Para usar a interface oficial Swagger UI em vez do leitor básico, instale os arquivos opcionais em diretório isolado com rede disponível e reabra a página. A opção não altera o lock da aplicação.

```powershell
npm.cmd install --prefix ./.swagger --ignore-scripts --no-audit --no-fund --no-save --package-lock=false swagger-ui-dist@5.31.0
npm.cmd run docs
```

[Contrato OpenAPI](docs/openapi.json) · [35 operações](docs/evidencias/ROTAS.md) · [Postman v2.1](docs/Perto.postman_collection.json). Importe a coleção em espaço privado. Use baseUrl com /api e o mesmo host para todas as chamadas. Defina variáveis locais com contas fictícias, sem sincronizar segredos. Faça login no perfil necessário, mantenha o cookie, preencha os IDs pelas respostas e atualize revision a cada alteração. Para RF16, copie cancellationRequestId para solicitacao. Para RF20 use apenas um link de teste privado. O teste IPC nunca imprime o link.

### Pedidos e migração V9

O cliente cancela enquanto recebido. A loja também pode recusar o recebimento. Em preparação, o cliente solicita análise. Na lista do lojista, atualizar a lista e aceitar ou recusar o cancelamento. PATCH /api/orders/{id}/cancellation-decision exige requestId e decision igual a accept ou reject. A negativa mantém o preparo e permite nova solicitação. A saída encerra uma análise aberta sem registrar negativa. Em trânsito, trate diretamente com a loja. Após entrega, não há cancelamento comum.

A V9 amplia tipos de evento e preserva os registros anteriores. Para uma base existente, siga o procedimento de backup antes do primeiro início. O código foi testado com bancos descartáveis. Nunca aponte produção para uma base de demonstração.

### Materiais

- [Especificação acadêmica](docs/ESPECIFICACAO_TECNICA_FINAL.md), [diagramas](docs/diagramas/) e [relatório](docs/RELATORIO_FINAL_MVP.md).
- [Matriz de requisitos](docs/evidencias/MATRIZ_RF.md), [testes e aceite](docs/evidencias/README.md) e [implantação](docs/IMPLANTACAO.md).
- O [relatório de 11/12/2026](docs/historico/RELATORIO_FINAL_MVP_2026-12-11.md) registra a etapa anterior. Prevalecem os contratos e a configuração atuais.

## Executar no IntelliJ ou VS Code

```powershell
npm.cmd ci
npm.cmd run dev:full
```

Abra o endereço local exibido pelo Vite, normalmente `http://127.0.0.1:5173`. `dev:full` inicia a interface Vite e a API Node.js; a API usa a porta 3001 e o Vite encaminha `/api` para ela. Para executar em duas janelas de terminal, use `npm.cmd run api` e `npm.cmd run dev`.

Com NODE_ENV ausente ou development, a API inicia em desenvolvimento. Somente development e test carregam catálogo de demonstração. Contas demonstrativas só são inseridas com a tabela de usuários vazia nesses modos. Defina DEMO_PASSWORD no ambiente antes do primeiro uso para escolher a senha local. Alterá-la depois não redefine contas existentes.

Contas de cliente e loja para demonstração:

| Perfil | E-mail |
| --- | --- |
| Cliente | `cliente@perto.local` |
| Quintal Burger | `loja.quintal-burger@perto.local` |
| Forno da Vila | `loja.forno-da-vila@perto.local` |
| Sabor da Terra | `loja.sabor-da-terra@perto.local` |
| Verde & Grão | `loja.verde-grao@perto.local` |

As contas acima são exclusivas da demonstração. Em uma base nova, forneça DEMO_PASSWORD pelo ambiente antes de iniciar. Sem a variável, vale apenas a senha demonstrativa local definida em api/config.mjs. Em uma base existente, mantenha as senhas já usadas. Nunca use dados reais, senhas compartilhadas ou a base de demonstração em produção.

## Persistência, migração e recuperação

1. Antes da primeira execução após atualizar, encerre as instâncias anteriores da API e todos os escritores SQLite. Confira a branch e execute os testes. Não apague data/ nem separe os arquivos -wal e -shm da base original.
2. Use `npm.cmd run api` isoladamente no primeiro início. O servidor usa data/delivery-local.sqlite. Uma base existente com migrações pendentes exige bloqueio de escrita BEGIN IMMEDIATE e backup nativo do SQLite com o WAL confirmado em data/backups/pre-migration-*.sqlite, antes de alterar o esquema. A API testa integrity_check e foreign_key_check no backup e após cada versão. Banco novo não precisa de backup inicial.
3. Confira a mensagem de backup, a saúde e os pedidos antigos. A tabela schema_migrations identifica as versões aplicadas. V1 registra a base legada, V2 acrescenta FK do proprietário, índices, refused e eventos auditáveis, V3 cria sessões e revogação por mudança de perfil, V4 vincula endereços ao cliente. Casos ambíguos ficam em migration_warnings. Não ajuste o histórico por suposição.
4. Se houver bloqueio, integridade inválida ou falha, pare e investigue. Não force o registro de versões. Para restaurar, desligue os processos, preserve a pasta data inteira em separado e valide uma cópia do backup em diretório novo com `node --input-type=module -e "import {DatabaseSync} from 'node:sqlite'; import {verify} from './api/database/migrate.mjs'; const db=new DatabaseSync(process.argv[1],{readOnly:true}); verify(db); db.close()"` seguido do caminho da cópia. Com o ambiente parado, utilize uma pasta data limpa e a cópia verificada como delivery-local.sqlite, sem arquivos auxiliares da outra base. Inicie uma versão compatível e confira contagens e histórico antes de retomar. O backup é anterior à migração e não inclui operações posteriores.
5. Restrinja o acesso à pasta, mantenha cópias protegidas fora do projeto e defina retenção. O backup de migração não substitui backups periódicos.

## Configuração e segurança

- A API lê process.env, sem carga automática de .env. NODE_ENV ausente equivale a development. Use test apenas nos testes. Em production use HTTPS, APP_ORIGIN com origem HTTPS exata sem barra final e uma base própria. APP_URL assume APP_ORIGIN em produção. Se definida, deve ser idêntica. Não há mais JWT_SECRET.
- API_PORT padrão 3001 em loopback. Se mudar, alinhe o proxy de vite.config.ts. Origens locais permitidas fora de produção — localhost e 127.0.0.1 por HTTP nas portas 5173 e 3001. APP_ORIGIN permite a origem adicional explícita. Não há CORS permissivo. Para clientes sem Origin e Referer, enviar X-Perto-Request com valor 1. Requisições de escrita com conteúdo precisam de application/json e até 100000 bytes.
- LOGIN_LIMIT padrão 8 por conta, LOGIN_WINDOW_MS padrão 300000. O limite por origem TCP é dez vezes o de conta e inclui sucessos. O proxy pode concentrar usuários. Ajustar após medir o uso local. Janela fixa por processo, sem confiar em cabeçalhos de proxy.
- Novo login obrigatório para cookies antigos. Sessões SQLite por 12 horas, cookie HttpOnly, SameSite=Lax, Secure em produção. Logout revoga a sessão atual. Dados privados do navegador ficam em memória. Endereços pertencem à conta, sem importação do armazenamento antigo. Mudança de conta descarta estado e a sacola anônima é mantida somente na passagem para o primeiro login de cliente.
- Textos comuns até 250 caracteres, nome 100, e-mail 160, telefone 30, descrição 500, categoria 50 e nota 300. Novas senhas entre oito caracteres e 1024 bytes. Senhas legadas continuam sujeitas ao limite do corpo. Valores em centavos inteiros. Até 30 linhas por pedido e 1 a 20 unidades por linha.

## Verificar localmente

```powershell
node --check api/server.mjs
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Os testes com node:test criam cópias da API em diretórios temporários próprios, usam portas locais livres e bancos sintéticos e encerram seus processos. Em ambiente com restrição de leitura do esbuild, após o typecheck, use `node node_modules/vite/bin/vite.js build --configLoader runner`. Para iniciar o front-end nessa condição, use `node node_modules/vite/bin/vite.js --configLoader runner` com `npm.cmd run api` em outro terminal.

## Funcionalidades

- Cliente: conta e login, catálogo, pesquisa e filtros, favoritos, produto e adicionais, sacola de um estabelecimento, endereços, pedido, histórico e acompanhamento.
- Pagamento: escolher pagamento no ato da entrega ou combinar diretamente com o estabelecimento. A plataforma não cobra nem processa pagamentos e não tem chat.
- Estabelecimento: acesso por conta vinculada, resumo, lista de pedidos, atualização sequencial de status, histórico, CRUD de produtos, disponibilidade e estado aberto/fechado.
- API: catálogo público, sessão de usuário, registro e login, pedidos por perfil, status e operações de produtos vinculadas ao lojista.
- Dados: SQLite relacional local; senha protegida com scrypt, cookie de sessão HttpOnly e SameSite, acesso de pedidos limitado por perfil e estabelecimento.

## Rotas comerciais da API

- `GET /api/health`
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/establishments`, `GET /api/products?establishmentId=...`
- `GET /api/addresses`, `POST /api/addresses`, `PATCH /api/addresses/:id`, `DELETE /api/addresses/:id`. O checkout aceita o endereço completo ou o identificador salvo do titular.
- `GET /api/orders`, `POST /api/orders`, `GET /api/orders/:id`
- `PATCH /api/orders/:id/status`, `PATCH /api/orders/:id/cancel`, `PATCH /api/orders/:id/cancellation-request`, `PATCH /api/orders/:id/cancellation-decision`, `PATCH /api/orders/:id/refuse`
- `GET /api/merchant/profile`, `PATCH /api/merchant/profile`
- `GET /api/merchant/products`, `POST /api/merchant/products`, `PATCH /api/merchant/products/:id`, `DELETE /api/merchant/products/:id`

O pedido é verificado e calculado no servidor. A exclusão de produto o retira do catálogo sem apagar itens históricos de pedidos. O status guarda data, hora e responsável.

O lojista pode recusar pedidos recebidos da própria loja sem justificar. O banco e a API usam refused para a recusa inicial. Cada novo evento guarda tipo, estado anterior quando aplicável, estado resultante, data, autor estável e nome para exibição. Uma solicitação em preparo mantém o status. Veja [OpenAPI](docs/openapi.json) para os contratos.

## Estrutura

- `src/app/` e `src/features/` — interface React e fluxos do cliente e lojista.
- `src/services/` — cliente HTTP e isolamento do estado em memória.
- `api/server.mjs`, `app.mjs`, `http.mjs` e `config.mjs` — ciclo de vida, rotas, HTTP e ambiente.
- `api/database/` — conexão, migrações e seeds. `api/modules/` — autenticação, sessões, limites, endereços, catálogo e pedidos.
- `data/delivery-local.sqlite` — banco local criado ao iniciar, ignorado pelo Git.
- `docs/` — especificação, referências visuais e relatórios do projeto.

## Limitações desta versão

- SQLite em uma instância, com armazenamento persistente e backup externo em eventual implantação.
- Os quatro estabelecimentos demonstrativos permanecem sem histórico administrativo retroativo.
- E-mail externo depende da instalação e configuração autorizada. Pagamentos online, chat e rastreamento GPS seguem fora do escopo.
- Sacola, favoritos, avaliações e edições locais de perfil são temporários. Os dados originais do perfil vêm da API. Não há sincronização das preferências entre dispositivos.
- RF10 com 15/18 verificações manuais na versão de referência. Falta homologar a rejeição por e-mail após o ajuste. Node 24 e hospedagem pública seguem pendentes.

## Administração

Com a API parada, após o procedimento de migração, use no terminal local `node api/bootstrap.mjs` com o mesmo ambiente da API. Nome, e-mail, senha e confirmação têm entrada oculta. Use senha exclusiva e longa, mínimo de oito caracteres. Não passe argumentos. V5 garante um único principal. Entre em /admin para criar administradores comuns. A conta principal também usa a sessão normal.

V6 cria o perfil applicant, solicitações e decisões. Em /estabelecimento envie os dados e entre para acompanhar ou corrigir. Em /admin confira os dados e registre a decisão. A aprovação encerra as sessões anteriores. Entre novamente em /lojista/entrar e configure a loja antes de abrir.

## Notificações e SMTP

A decisão e o aviso interno são gravados na mesma transação. A leitura só altera o aviso do titular. O envio ocorre após a confirmação. A rejeição informa o motivo e orienta a corrigir e reenviar o cadastro. Escreva o motivo sem documentos, senhas, tokens ou detalhes internos, pois o destinatário receberá o texto validado.

RF10 e RF20 usam limites de 15 s para conexão, 15 s para saudação e 30 s para inatividade do socket. No Nodemailer 10.6.6, a saudação também depende do tempo restante de conexão. Há no máximo uma repetição após 500 ms, com a mesma mensagem e sem gerar outro token. Ela exige uma das condições abaixo e ausência de indicação de aceite ou erro permanente.

- `ETIMEDOUT` em `CONN`, sem resposta SMTP, com `CONNECT_TIMEOUT` ou `GREETING_TIMEOUT`.
- `EENVELOPE` em `MAIL FROM` ou `RCPT TO` com resposta 421, 450, 451 ou 452.

Autenticação, destinatário inválido, recusa permanente, etapa incerta, queda de conexão, timeout genérico ou de socket e falha em `DATA` encerram o envio sem repetição. O SMTP não garante entrega exatamente uma vez. `accepted` significa aceite pelo servidor. Verifique também a caixa de entrada e o spam. Não refaça a decisão para forçar o envio.

A tabela V7 `mail_attempts` mantém uma linha por envio lógico, com resultado final após até duas chamadas. As falhas geram avisos no terminal da API com o ID da linha, categoria e número da chamada quando houve transporte. As categorias são `timeout`, `connection_error`, `authentication_error`, `recipient_rejected`, `temporary_smtp_error`, `permanent_smtp_error` e `unknown_error`. A categoria não é persistida no SQLite. Se a API parar, o envio pode ficar ausente ou pendente, sem retomada automática.

Use `node --test tests/mail.test.mjs tests/platform.test.mjs` para simular o transporte e testar a captura JSON local sem SMTP real. Por padrão SMTP desligado. Após instalar dependências, apenas com autorização, use ambiente privado conforme .env.example, MAIL_MODE=smtp, SMTP_HOST=smtp.gmail.com, SMTP_PORT=465, SMTP_SECURE=true, SMTP_USER e MAIL_FROM da conta autorizada e SMTP_PASS com senha de app se permitida pela conta Google com verificação em duas etapas. Alternativa 587 com false e STARTTLS obrigatório. Não use a senha pessoal. Inicie com variáveis do processo ou node --env-file=.env api/server.mjs. Não coloque credenciais em VITE_*. Consulte [Nodemailer](https://nodemailer.com/smtp) e [Google](https://support.google.com/accounts/answer/185833).

## Recuperação

V8 mantém somente o hash do último token por conta, válido por 15 minutos. A próxima solicitação descarta o anterior e limpa expirados. Uso único revoga sessões pelo gatilho V3. A troca de e-mail ou perfil invalida links. Limites em memória por janela de 15 minutos, 3 solicitações por e-mail e 30 por IP, 6 tentativas por token e 60 por IP. Configure APP_URL como origem confiável sem barra final, igual a APP_ORIGIN em produção (HTTPS). A resposta é neutra mesmo sem envio. O link usa fragmento, removido ao abrir. Sem SMTP autorizado, valide com npm.cmd test. O lockfile inclui a integridade do Nodemailer 10.6.6.
