# Pertô · Especificação técnica final do MVP

Faculdade Princesa do Oeste · Análise e Desenvolvimento de Sistemas · 5º semestre · Projeto Integrador

Bruno Jeronimo do Nascimento e João Victor da Silva Mineiro · Orientação de Wellington Ribeiro Menezes

Referência de entrega acadêmica em 14/12/2026. Material para revisão da equipe.

## 1. Visão geral

Pedidos dispersos por telefone e redes sociais dificultam a conferência de valores e o acompanhamento. O Pertô reúne a consulta de comércios locais, a compra e o histórico de atendimento em uma aplicação web. O lojista administra produtos e pedidos próprios. A plataforma verifica novos cadastros. A hipótese de que o histórico reduz dúvidas ainda precisa de avaliação com usuários.

## 2. Escopo e requisitos

Não há cobrança eletrônica, GPS, chat, entregador próprio, rotas otimizadas, cupons ou fidelidade. A entrega cabe às partes. Favoritos, avaliações e alterações locais de perfil são temporários.

Os 20 RF estão implementados na integração. **AT** indica aprovação automática nos cenários descritos com homologação final pendente. O histórico manual foi informado por João, por fase, grupo ou requisito. As referências F1, F2 e F3 não atribuem aceite individual a um teste sem evidência específica. **—** indica ausência de registro específico.

Os arquivos de interface estão em src/features, os módulos em api/modules e os testes em tests/ com sufixo .test.mjs. As rotas têm prefixo /api. A tabela de [operações e permissões](evidencias/ROTAS.md) detalha os métodos.

|RF e regra|Interface e módulo|Rotas|Teste automático e evidência|Manual histórico|Estado e conferência restante|
|---|---|---|---|---|---|
|RF01 Cadastrar e autenticar cliente, sessão revogável|AccountPages, ClientProvider, auth e sessions|auth/register, login, me, logout sob auth|auth, orders e security · duplicata, cookie, limites, alteração, logout|F1 entrada, F2 autenticação|AT · repetir em duas abas|
|RF02 Descobrir lojas e consultar itens disponíveis|DiscoveryPages e catalog|establishments, products|orders e security · catálogo público sem pausados ou arquivados|F1 consulta|AT · busca, filtros e falha de rede|
|RF03 Sacola de uma loja, alteração, retirada e confirmação de troca|DiscoveryPages, cart.ts, ClientProvider e OrderPages|Sem persistência da sacola, POST orders revalida|privacy · soma, limite e troca confirmada. orders nega mistura|F1 sacola|AT · editar, remover e desistir da troca no navegador|
|RF04 Selecionar endereço do titular e validar campos|AccountPages, addresses|addresses, addresses/{id}, orders|security · CRUD, uso cruzado e cópia imutável|F2 endereços|AT · retorno ao checkout|
|RF05 Registrar itens, loja aberta, opções e totais calculados no servidor|OrderPages e orders|POST orders|orders · 201, preço adulterado, adicional inválido, divergência de total e rollback|F1 compra, F2 pedidos|AT · confirmar alteração de preço em tela|
|RF06 Acompanhar somente o próprio pedido, inclusive terminais|OrderPages, StatusTimeline e orders|GET orders e orders/{id}|orders · detalhe, recusa e reinício|F1 atualização|AT · conferir atualização periódica e rede lenta|
|RF07 Receber responsável, loja, documento, endereço, telefone, e-mail e senha|Platform, applications|POST applications|platform · cadastro, duplicata e campos inválidos|F3 solicitações|AT · revisar avisos de privacidade|
|RF08 Aprovar ou rejeitar com motivo, operação só após aprovação|Platform, applications|admin/applications|platform · negação sem motivo, mudança de perfil, loja fechada e concorrência|F3 administração|AT · verificar reentrada|
|RF09 Editar pendência própria, corrigir rejeição e reenviar com revisão|Platform, applications|GET e PATCH applications|platform · escopo, versão obsoleta e reenvio|F3 solicitações|AT · conferir edição em abas|
|RF10 Avisar aprovação e rejeição em caixa persistente e e-mail|Platform, applications e mail|notifications e admin/applications|platform e mail · motivo, leitura, isolamento, falhas e repetição limitada|João · 15/18 em cd1367d, aprovação recebida|Parcial · confirmar rejeição com motivo e ausência de duplicação após o ajuste|
|RF11 Auditar autor, alvo, motivo, resultado e horário|Platform, applications, decisions no SQLite|admin/applications e applications|platform · releitura da decisão após reinício e histórico por perfil|F3 administração|AT · comparar visibilidade do revisor|
|RF12 Criar, editar, pausar e arquivar produtos da loja sem perder histórico|MerchantPages e catalog|merchant/products e /{id}|orders e security · preço, pausa, arquivo e isolamento|F3 regressão comercial geral|AT · editor e confirmação em tela|
|RF13 Atender só a loja vinculada e recusar no recebimento|MerchantPages, auth e orders|orders, orders/{id}, /refuse|orders · duas lojas e terminal refused|F1 painel e recusa, F2 pedidos|AT · filtros e lista atualizada|
|RF14 Persistir anterior, novo, responsável e instante atomicamente|OrderHistory, orders, versions|GET orders e orders/{id}|migrations e orders · legado, autor, histórico e falha induzida|F2 pedidos|AT · conferir eventos novos e antigos|
|RF15 Avançar recebido → preparo → saída → entregue sem saltos|MerchantPages e orders|orders/{id}/status|orders · matriz 6 × 6 e concorrência|F1 avanço|AT · testar dois operadores|
|RF16 Cancelar no recebimento, pedir análise no preparo, contato em trânsito e vedação após entrega|OrderPages, MerchantPages e orders|orders/{id}/cancel, /cancellation-request, /cancellation-decision|orders · aceite, negativa, reenvio, análise obsoleta, saída, rollback e disputa|João · 27/27 em cd1367d|Homologado na referência|
|RF17 Registrar pagamento direto na entrega ou combinado|OrderPages, MerchantPages e orders|POST e GET orders|orders · duas modalidades e rejeição de online|F1 compra geral|AT · conferir texto em ambos os perfis|
|RF18 Principal único por comando, só ele cria administradores|bootstrap.mjs, Platform e platform|admin/accounts|platform · principal único e negativas|F3 administração|AT · repetir comando em terminal isolado|
|RF19 Validar perfil, propriedade, vínculo e origem no servidor|app.mjs, auth, sessions e api.ts|Todas as rotas protegidas|security, privacy, platform e orders · sete contextos e negativas entre lojas e clientes|F2 privacidade, F3 áreas restritas|AT · dispositivo compartilhado e expiração|
|RF20 Redefinir senha por link único de 15 min com hash e revogação|AccountPages, recovery, mail e sessions|auth/recovery, auth/reset|platform e mail · token único, repetição do mesmo link, prazo, revogação e limites|João · 14/14 com Gmail em cd1367d|Homologado na referência · regressão simulada após o ajuste|


|RNF|Critério e situação|
|---|---|
|01 Usabilidade|Componentes responsivos e foco visível. Conferir a versão final em navegador.|
|02 Privacidade|Isolamento, projeções mínimas e demonstração com dados sintéticos. Governança pendente.|
|03 Credenciais|scrypt, salt individual, tokens opacos protegidos por hash e recuperação única.|
|04 Acesso|Perfil, titularidade e vínculo avaliados no servidor, com negativas automatizadas.|
|05 Integridade|Transações, FKs, cópias históricas e auditoria de decisões.|
|06 Operação|Índices e consultas por recurso. Metas de carga, compatibilidade e disponibilidade ainda não aferidas.|

## 3. Stack tecnológica

Node.js 24 alvo, 26.13.1 executado, npm 11.20.0 e SQLite 3.54.1. A instalação por lock usa React e React DOM 19.3.1, react-router-dom 7.18.7, Inter 5.3.0, TypeScript 5.8.3 estrito, Vite 6.4.6, plugin React 4.7.0, tipos React 19.3.3 e React DOM 19.3.0, Nodemailer 10.6.6. API com node:http, node:crypto e node:sqlite. Testes node:test. Git/GitHub preservam autoria. Figma orienta componentes. OpenAPI 3.0.3 e coleção Postman v2.1 documentam a API.

## 4. Arquitetura

O monólito modular preserva a interface e o servidor existentes. Reduz os serviços necessários à demonstração e permite confirmar dados e histórico em uma única transação SQLite. React Router organiza as páginas. O cliente envia JSON na mesma origem e atualiza pedidos a cada cinco segundos e catálogo a cada quinze. O painel da loja dispõe de atualização manual. app.mjs associa métodos a perfis e serviços. A API calcula valores em centavos, verifica vínculos e registra eventos. O envio de e-mail ocorre após a confirmação do banco. Não há fila durável.

## 5. Diagramas

As imagens são editáveis em SVG. Cada figura acompanha uma fonte Mermaid e um PNG para inserção no texto acadêmico.

**Figura 1** · Participantes, navegador, módulos da API e confirmação anterior ao envio de e-mail. [SVG](diagramas/arquitetura.svg) · [PNG](diagramas/arquitetura.png) · [Mermaid](diagramas/arquitetura.mmd)

**Figura 2** · Casos de uso por perfil com as restrições de RF19. [SVG](diagramas/casos-de-uso.svg) · [PNG](diagramas/casos-de-uso.png) · [Mermaid](diagramas/casos-de-uso.mmd)

**Figura 3** · Tabelas da V9 e cardinalidades físicas das chaves estrangeiras. [SVG](diagramas/er.svg) · [PNG](diagramas/er.png) · [Mermaid](diagramas/er.mmd)

**Figura 4** · Sequência da compra até a resposta do servidor. [SVG](diagramas/pedido.svg) · [PNG](diagramas/pedido.png) · [Mermaid](diagramas/pedido.mmd)

**Figura 5** · Aprovação, concessão de acesso comercial e notificação. [SVG](diagramas/aprovacao.svg) · [PNG](diagramas/aprovacao.png) · [Mermaid](diagramas/aprovacao.mmd)

**Figura 6** · Redefinição por link de uso único e revogação. [SVG](diagramas/recuperacao.svg) · [PNG](diagramas/recuperacao.png) · [Mermaid](diagramas/recuperacao.mmd)

**Figura 7** · Execução local com proxy Vite e arquivo persistente. [SVG](diagramas/implantacao.svg) · [PNG](diagramas/implantacao.png) · [Mermaid](diagramas/implantacao.mmd)

## 6. Modelo físico e API

O [esquema SQL](diagramas/schema.sql) contém tabelas, atributos, tipos, defaults, restrições, índices e gatilhos extraídos de uma base descartável. Para regenerar o DDL e er.mmd execute `node scripts/schema.mjs` na raiz. A representação impressa lista cada FK sob sua coluna. Na fonte Mermaid, as linhas conectam as entidades.

|Área|Tabelas e restrições relevantes|
|---|---|
|Identidade|users com e-mail único, perfil e índice parcial de principal único. sessions admite várias sessões. password_resets permite um hash vigente por conta.|
|Comércio|establishments e users possuem referências opcionais em sentidos distintos. A API exige correspondência para operar. products pertence a uma loja. customer_addresses guarda JSON por titular.|
|Compra|orders tem código único e endereço copiado. order_items referencia produto e preserva nome, preço, quantidade e adicionais. order_events mantém anterior, novo, nome, vínculo do autor quando conhecido, horário, tipo e nota.|
|Plataforma|applications usa applicant como PK e documento único. decisions impede duplicação do par applicant e revision. notifications admite um registro por decisão. mail_attempts aceita decisão nula na recuperação e uma linha por decisão vinculada, com o resultado final de até duas chamadas ao transporte. Ver [critérios de repetição](../README.md#notificações-e-smtp).|
|Migração|schema_migrations ordena versões e migration_warnings sinaliza ambiguidades do legado.|

A sacola existe em memória. Pagamento é uma modalidade do pedido. Administrador principal é uma condição de users. Cancelamentos usam os eventos e o marcador de solicitação em orders. Não existem tabelas independentes para esses conceitos. O serviço valida transições e propriedade além das restrições físicas.

|Método|Caminho|Perfil|HTTP|Finalidade|
|---|---|---|---|---|
|GET|/api/health|público|200|Verificar API|
|POST|/api/auth/register|público|201|Cadastrar cliente|
|POST|/api/auth/login|público|200|Entrar|
|POST|/api/auth/logout|opcional|200|Sair|
|GET|/api/auth/me|opcional|200|Consultar sessão|
|GET|/api/establishments|público|200|Consultar lojas|
|GET|/api/products|público|200|Consultar catálogo|
|GET|/api/merchant/profile|lojista|200|Consultar loja própria|
|PATCH|/api/merchant/profile|lojista|200|Atualizar loja própria|
|GET|/api/merchant/products|lojista|200|Consultar itens próprios|
|POST|/api/merchant/products|lojista|201|Criar item|
|PATCH|/api/merchant/products/{id}|lojista|200|Alterar item próprio|
|DELETE|/api/merchant/products/{id}|lojista|200|Arquivar item próprio|
|GET|/api/orders|cliente ou lojista|200|Listar pedidos próprios|
|POST|/api/orders|cliente|201|Comprar de uma loja com at_delivery ou agree_with_establishment|
|GET|/api/orders/{id}|cliente ou lojista|200|Detalhar pedido próprio|
|PATCH|/api/orders/{id}/status|lojista|200|Avançar uma etapa do pedido da loja|
|PATCH|/api/orders/{id}/refuse|lojista|200|Recusar pedido recebido da loja|
|PATCH|/api/orders/{id}/cancel|cliente|200|Cancelar pedido próprio recebido|
|PATCH|/api/orders/{id}/cancellation-request|cliente|200|Solicitar cancelamento em preparo|
|GET|/api/addresses|cliente|200|Listar endereços próprios|
|POST|/api/addresses|cliente|201|Salvar endereço|
|PATCH|/api/addresses/{id}|cliente|200|Atualizar endereço próprio completo|
|DELETE|/api/addresses/{id}|cliente|200|Remover endereço próprio sem alterar pedidos|
|POST|/api/admin/accounts|principal|201|Criar administrador comum (somente principal)|
|POST|/api/applications|público|201|Solicitar cadastro|
|GET|/api/applications|solicitante ou lojista|200|Solicitação e histórico do solicitante ou lojista|
|PATCH|/api/applications|solicitante|200|Editar ou reenviar como titular|
|GET|/api/admin/applications|administrador|200|Listar solicitações e decisões com autores (administradores)|
|POST|/api/admin/applications|administrador|200|Decidir como administrador, approved ou rejected (exige reason na rejeição)|
|GET|/api/notifications|solicitante ou lojista|200|Notificações do titular (solicitante ou lojista)|
|PATCH|/api/notifications|solicitante ou lojista|200|Marcar notificação própria como lida|
|POST|/api/auth/recovery|público|202|Resposta neutra. Limite de três por e-mail em 15 minutos|
|POST|/api/auth/reset|público|200|Consumir token único de 15 minutos e revogar sessões|
|PATCH|/api/orders/{id}/cancellation-decision|lojista|200|Analisar solicitação pendente em preparo|

O servidor também responde OPTIONS 204 para as rotas conhecidas. Consultar parâmetros, corpo, exemplos, cookies e erros no [contrato](openapi.json).

## 7. Segurança e LGPD

A conta usa nome, e-mail, telefone e senha derivada. A entrega usa endereço. A análise comercial requer documento e dados do responsável. A aplicação limita o acesso ao titular, à loja vinculada ou à administração conforme a operação. O histórico do solicitante omite a identidade do revisor. Não há armazenamento de dados de cartão.

Senhas com scrypt N=16384, r=8, p=1 e salt individual. Sessão de 12 horas via cookie HttpOnly, SameSite=Lax, Secure em produção. Só o digest do identificador permanece no banco. O token de recuperação usa 32 bytes aleatórios, hash SHA-256, 15 minutos, consumo condicional e revogação. Limites por origem TCP e conta ou token em memória. Escritas verificam origem. Mensagens externas e credenciais ficam fora dos logs. Antes do uso público, rever custo da derivação, retenção e descarte de dados e backups, direitos dos titulares, autorização de acesso e resposta a incidentes. Sem atestado de conformidade.

## 8. Implantação, ambientes e testes

[Instruções e configuração](../README.md) · [Evidências e checklist](evidencias/README.md). Testes sintéticos e Node 26.13.1. Clone local limpo em 7ad637a, npm ci offline, 48/48, TypeScript e build runner aprovados. Build padrão limitado pelo esbuild no executor. Histórico manual informado por João de 10/10, 21/21 e 42/42 nas respectivas fases. RF10 e RF20 com transporte JSON e captura IPC. Em 15/12, João confirmou recebimento na aprovação e em RF20. A rejeição continua em homologação. A Fase 7 ampliou a suíte a 50/50 com validação de host e backup. O ajuste de SMTP ampliou a suíte a 67/67 em simulação. [Avaliação e procedimento](IMPLANTACAO.md). Hospedagem pública não ativada. O pacote Swagger UI é opcional para consulta local. A coleção não foi executada no Postman.

## 9. Cronograma e riscos

A sequência registrada foi diagnóstico, integração dos históricos, migrações e sessão, administração, ciclo de pedidos, revisão de interface, documentação e avaliação de implantação. Datas individuais e distribuição de tarefas devem ser confirmadas pela equipe. Riscos principais incluem ambiente divergente, falha de comunicação externa e perda de arquivos locais. Mitigar com clone limpo, homologação em Node 24, avisos persistidos e restauração ensaiada antes da abertura. As consultas de listas não têm paginação. A implantação deve considerar a carga de uma única instância.

## 10. Referências e controle de versões

Revisão acadêmica de 14/12/2026. Base de integração cdb1e72, Fase 3 em 21534e3, contratos 835c759 e diagramas 7ad637a. Consultar o histórico Git para a cadeia completa. A identificação de versão do contrato é independente de tags do aplicativo.

- [Projeto consolidado](https://github.com/Jaovtrsm/Delivery_Local) e [referência funcional](https://github.com/bruno-jeronimo-ce/delivery-petro).
- [Figma](https://www.figma.com/design/LYdIkIWxi7Uau8Q7rkPR5s/MVP_App_Entregas_Locais?node-id=0-1) e materiais acadêmicos históricos preservados em docs.
- [Node.js SQLite](https://nodejs.org/api/sqlite.html) e [Nodemailer SMTP](https://nodemailer.com/smtp).
- [OpenAPI 3.0.3](https://spec.openapis.org/oas/v3.0.3.html), [Swagger UI](https://swagger.io/docs/open-source-tools/swagger-ui/usage/installation/) e [Postman Collection v2.1](https://schema.postman.com/collection/json/v2.1.0/draft-07/docs/index.html).
- [OWASP, armazenamento de senhas](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) e [recuperação](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).
