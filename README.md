# Pertô — delivery local

Plataforma web responsiva para clientes e pequenos estabelecimentos. A interface mantém a identidade, componentes, telas e dados de demonstração existentes na base do projeto; os fluxos de conta, catálogo, pedidos e gestão do estabelecimento usam uma API REST local.

Projeto original de João Victor da Silva Mineiro. Bruno Jeronimo do Nascimento contribuiu com a API, SQLite, integração do cliente e painel do lojista. A consolidação preserva os dois históricos Git.

## Requisitos

- Node.js 24 é o alvo com node:sqlite. Fase 1 executada provisoriamente no 26.13.1, ainda sem validação no 24.
- npm com package-lock.json.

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

Em produção, forneça NODE_ENV=production e JWT_SECRET aleatório exclusivo por ambiente. O servidor não carrega .env automaticamente. Use armazenamento próprio de produção, separado do desenvolvimento. Inicializar em produção não apaga dados preexistentes, inclusive demonstrações. API_PORT altera a porta da API, mas o proxy de desenvolvimento espera 3001.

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

## Rotas da API

- `GET /api/health`
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/establishments`, `GET /api/products?establishmentId=...`
- `GET /api/orders`, `POST /api/orders`, `GET /api/orders/:id`
- `PATCH /api/orders/:id/status`, `PATCH /api/orders/:id/cancel`, `PATCH /api/orders/:id/cancellation-request`, `PATCH /api/orders/:id/refuse`
- `GET /api/merchant/profile`, `PATCH /api/merchant/profile`
- `GET /api/merchant/products`, `POST /api/merchant/products`, `PATCH /api/merchant/products/:id`, `DELETE /api/merchant/products/:id`

O pedido é verificado e calculado no servidor. A exclusão de produto o retira do catálogo sem apagar itens históricos de pedidos. O status guarda data, hora e responsável.

O lojista pode recusar somente pedidos recebidos da própria loja. A operação /refuse não exige motivo. Pedido e evento são confirmados na mesma transação. A API expõe refused para a recusa e cancelled para o cancelamento. Para preservar o esquema atual, o SQLite usa o estado terminal cancelled em ambos e o evento refused diferencia a recusa. Códigos PT- com sete dígitos são reservados dentro da transação.

## Estrutura

- `src/app/` e `src/features/` — interface React e fluxos do cliente e lojista.
- `src/services/` — chamadas REST e armazenamento local de preferências/endereço.
- `api/server.mjs` — API REST e inicialização do banco SQLite.
- `data/delivery-local.sqlite` — banco local criado ao iniciar, ignorado pelo Git.
- `docs/` — especificação, referências visuais e relatórios do projeto.

## Limitações desta versão

- Banco em arquivo local, pensado para execução e apresentação do MVP; publicação multiusuário precisa de banco e infraestrutura gerenciada.
- O acesso do estabelecimento é criado por seed para os quatro estabelecimentos demonstrativos; cadastro público de novos lojistas e administração de plataforma ficam fora desta versão.
- Recuperação de senha por e-mail, notificações externas, pagamentos online, chat e rastreamento GPS não são implementados.
- Avaliações, favoritos e endereços ainda ficam no navegador. Produtos, contas e pedidos ficam no SQLite. A sessão usa cookie assinado, ainda sem revogação persistente.
- Análise de solicitação de cancelamento em preparo e auditoria com estado anterior explícito permanecem pendentes. Esta versão não está homologada para produção.
