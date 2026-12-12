# Relatório final — Delivery Local (Pertô)

**Data:** 11 de dezembro de 2026  
**Base do projeto:** arquivo `Delivery_Local-master.zip` enviado pelo solicitante e especificações incluídas no próprio projeto.

## Resumo

O MVP foi desenvolvido sobre o front-end React/Vite fornecido no ZIP. A experiência original de compra foi mantida e conectada a uma API REST local com persistência relacional SQLite. O escopo inclui navegação por estabelecimentos e produtos, sacola de uma única loja, cadastro e acesso do cliente, endereços existentes do protótipo, criação e acompanhamento de pedidos e painel autenticado para o estabelecimento.

**Decisão de negócio confirmada:** não há pagamentos online nem chat. No checkout, o cliente escolhe pagamento no ato da entrega ou a combinar diretamente com o estabelecimento. O sistema registra a escolha no pedido e não captura, processa ou liquida valores.

## Funcionalidades entregues

- Catálogo público com estabelecimentos e produtos vindos do banco de dados; disponibilidade e informações básicas da loja podem ser administradas pelo lojista.
- Conta e sessão do cliente, criação de pedido com validações no servidor, endereço e uma das duas formas de pagamento acordadas diretamente.
- Pedido associado a somente um estabelecimento; totais e preços recalculados na API; itens e preços registrados como histórico do pedido.
- Consulta de pedidos pelo cliente e painel de estabelecimento com lista, endereço, total, forma de pagamento e histórico de status.
- Atualização do andamento pelo lojista: recebido, em preparo, saiu para entrega e entregue. Pedidos em preparo podem receber solicitação de cancelamento do cliente.
- Gestão de produtos pelo lojista: inclusão, edição, pausa/reativação e remoção do catálogo preservando referências históricas.
- Interface do cliente existente preservada; área de lojista adicionada com autenticação, visão geral, pedidos, catálogo e configurações.
- Persistência em SQLite com chaves estrangeiras, índices e tabelas para estabelecimentos, usuários, produtos, pedidos, itens e eventos de status.

## Arquitetura e tecnologias

| Camada | Implementação |
|---|---|
| Interface | React 19, TypeScript, Vite 6 e React Router |
| API | Node.js 24, servidor HTTP nativo, rotas REST JSON |
| Banco | SQLite via `node:sqlite` |
| Autenticação | Senhas derivadas com scrypt; sessão assinada em cookie HttpOnly, SameSite=Lax |
| Execução local | Vite na porta 5173 e API na porta 3001, iniciados juntos |

## Como executar

Requer Node.js 24 ou superior. Dentro da pasta `Delivery_Local`, execute:

```text
npm install
npm run dev:full
```

Abra `http://127.0.0.1:5173`. O banco local é criado em `data/delivery-local.sqlite` na primeira inicialização. Para produção, configure `JWT_SECRET`; a API impede iniciar em modo de produção sem segredo próprio e não cria contas demonstrativas nesse modo.

### Acessos demonstrativos locais

Senha inicial: `PertoDemo2026!` (pode ser substituída com `DEMO_PASSWORD` antes de inicializar um banco novo).

- Cliente: `cliente@perto.local`
- Estabelecimentos: `loja.quintal-burger@perto.local`, `loja.forno-da-vila@perto.local`, `loja.sabor-da-terra@perto.local` e `loja.verde-grao@perto.local`

O painel de lojista está em `/lojista/entrar`. As contas demonstrativas são somente para desenvolvimento local.

## Verificação realizada

- Verificação sintática da API com `node --check api/server.mjs`.
- Verificação TypeScript com `node node_modules/typescript/bin/tsc -b --pretty false`.
- Geração de build de produção com `node node_modules/vite/bin/vite.js build`.
- As três verificações foram concluídas sem erros. Não foi criada suíte automatizada de testes.

## Limites conhecidos e próximos passos

- Endereços, favoritos e partes de perfil/avaliação herdadas do protótipo ainda usam armazenamento local do navegador; contas e pedidos são persistidos pela API.
- Cadastro público de estabelecimento, recuperação real de senha, serviço de notificações e painel administrativo de plataforma não foram conectados a fluxos operacionais completos.
- O banco SQLite e a sessão são adequados para execução local/demonstração; implantação multi-instância exigiria banco e gestão de sessões apropriados à hospedagem.
- Estimativas de entrega e dados iniciais do catálogo são demonstrativos. Não há integração de GPS, chat ou pagamento eletrônico.
- O projeto foi validado por compilação e build. A execução integrada em ambiente de produção e validação operacional com estabelecimentos reais permanecem etapas posteriores.

## Conclusão

O repositório recebido foi transformado em um MVP executável com persistência local, fluxo de pedidos e operações essenciais de lojista, respeitando as escolhas do solicitante: pagamento na entrega ou combinado com o estabelecimento, sem pagamentos online e sem chat. As instruções dos documentos anexados serviram como referência de escopo; foram aplicadas em conjunto com a definição explícita do solicitante sobre pagamentos e comunicação.
