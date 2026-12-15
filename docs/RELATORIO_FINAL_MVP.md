# Pertô · relatório final do MVP · 14/12/2026

**Atualização de 15/12/2026** · João confirmou a publicação de cd1367d e a aplicação de V1 a V9. O RF10 teve 15/18 verificações confirmadas. A aprovação chegou e o envio da rejeição falhou. A correção local acrescenta o motivo e limita a repetição SMTP. São 67/67 testes em ambiente isolado. A entrega real da rejeição e a autorização para publicar a correção seguem pendentes. As referências anteriores a pendências de publicação, migração e homologação são históricas.

## A. Resumo executivo

A integração local reúne os 20 requisitos, da descoberta de lojas à recuperação de senha. A plataforma web atende cliente, solicitante, lojista, administrador e principal. Registra pagamentos diretos entre as partes. Não há processamento financeiro, chat ou GPS. João Victor da Silva Mineiro mantém a decisão de aceite. Bruno Jeronimo do Nascimento contribuiu com a aplicação, a API, a persistência e os fluxos comerciais. Os dois históricos estão preservados.

**Situação em 14/12, antes da publicação.** Há evidência automática nos 20 RF. A homologação das mudanças recentes, a entrega externa de e-mail e a publicação permanecem abertas. A base existente foi preservada em V8. A migração V9 foi ensaiada em cópias sintéticas.

## B. Resultado por fase

|Controle|Entrega e limite|Suíte acumulada|
|---|---|---|
|Reconciliação e Fase 3|Partida em 21534e3. Incorporada a alteração prévia de integridade do lockfile. Nodemailer obrigatório no teste, captura JSON por IPC, notificações e recuperação verificadas localmente.|34/34|
|Fase 4|Decisão do lojista vinculado em RF16 e histórico transacional. Em preparo, aceite cancela e negativa permite novo pedido de análise. A saída encerra a análise sem registrar negativa. Em trânsito há contato direto. Entrega encerra a possibilidade de cancelar. A recusa no recebimento permanece distinta.|40/40|
|Fase 5|Revisão de rotas, identidade, foco, quantidade, troca de loja, retorno ao checkout e histórico. Consulta parcial ao Figma e às exportações existentes. Falta avaliação em navegador.|41/41|
|Fase 6|Checagem de produção e valor de compra, documentação de 35 operações, Postman, sete diagramas, evidências e especificação acadêmica. Documento de referência consultado sem edição.|45/45 e 48/48|
|Fase 7|Avaliação de implantação, escuta configurável e backup com WAL. Teste de dist por HTTP em ambiente descartável. Demonstração local recomendada.|50/50|
|Publicação|A conexão Git falhou e a autorização de redistribuição de terceiros não pôde ser confirmada. A integração foi mantida localmente.|Sem push|

## C. Matriz dos requisitos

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

## D. Resultados técnicos

- Ambiente Windows PowerShell, Node.js 26.13.1, npm 11.20.0 e SQLite 3.54.1. Node.js 24 continua sendo o alvo. Instalação em clone limpo com cache e lockfile, 75 pacotes. npm ls conferido. React e React DOM 19.3.1, React Router DOM 7.18.7, TypeScript 5.8.3 estrito, Vite 6.4.6 e Nodemailer 10.6.6.
- **50 testes aprovados de 50**, zero falhas, cancelamentos, ignorados ou pendentes. node:test com dados sintéticos, incluindo negativas de autorização, concorrência, transações, recuperação e backup. TypeScript aprovado. Verificação de sintaxe em 32 módulos de API, scripts e testes.
- **Build padrão falhou** ao carregar vite.config.ts. O esbuild recebeu acesso negado a um diretório ancestral no executor. O build do Vite com --configLoader runner passou. O servidor em modo de produção local respondeu 200 nas 11 consultas de páginas, saúde e recursos estáticos com esse dist. Nenhuma conta ou loja de demonstração na base nova de produção. HTTP não valida a interação das telas.
- V1 a V9 verificadas na suíte com base nova, legadas, WAL, rollback, chaves estrangeiras, reinício e backup. O esquema atualizado inclui 15 tabelas e 19 chaves estrangeiras. A leitura de uma cópia volátil dos bytes da base e do WAL existentes confirmou V1 a V8. A aplicação não foi iniciada na base de trabalho.
- Autorizações por perfil, titularidade e loja, origem em escritas, SQL parametrizado, scrypt, cookie opaco de 12 h, revogação no servidor e hash do token de 15 min. Os testes de RF10 e RF20 usam o transporte JSON do Nodemailer sem conexão SMTP. A revisão de segurança não certifica ausência de vulnerabilidades.
- Verificações próprias de rotas, permissões, referências e estrutura da coleção, além de consulta HTTP do leitor local. Sem validação externa de OpenAPI, execução no aplicativo Postman ou renderização do Swagger UI oficial.

## E. Homologação manual

- Fase 1, 10/10 em descoberta, autenticação, sacola, compra, operação, andamento, recusa e responsividade.
- Fase 2, 21/21 em banco e autenticação (6), privacidade e endereços (5), pedidos (7) e interface (3).
- Fase 3, 42/42 sem observações em administração, solicitações, avisos internos, regressão comercial, responsividade, teclado e validações. João também informou 34 testes e build padrão aprovados na versão anterior.

Não houve nova homologação manual. Chrome e Edge headless falharam ao inicializar perfis no executor. Os PNG de figma-reference são referências do protótipo.

### Checklist final em ambiente isolado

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

## F. Documentação

- [README e operação](../README.md), [OpenAPI 3.0.3](openapi.json), [servidor do leitor e do Swagger UI opcional](../scripts/docs.mjs) e [coleção Postman](Perto.postman_collection.json).
- [Especificação técnica final](ESPECIFICACAO_TECNICA_FINAL.md), [esquema SQL](diagramas/schema.sql), [implantação e backup](IMPLANTACAO.md).
- Diagramas em Mermaid, SVG e PNG na [pasta de diagramas](diagramas/). Abrir [arquitetura](diagramas/arquitetura.png), [casos de uso](diagramas/casos-de-uso.png), [modelo relacional](diagramas/er.png), [pedido](diagramas/pedido.png), [aprovação](diagramas/aprovacao.png), [recuperação](diagramas/recuperacao.png) e [implantação](diagramas/implantacao.png).
- [Evidências e roteiro](evidencias/README.md), [matriz](evidencias/MATRIZ_RF.md), [operações](evidencias/ROTAS.md), [relatório anterior](historico/RELATORIO_FINAL_MVP_2026-12-11.md) e [relatório desta entrega](RELATORIO_FINAL_MVP.md).
- Fora do repositório, na raiz do espaço de trabalho, planejamento/FINAL_REPORT.md, planejamento/PHASE_1_REPORT.md a planejamento/PHASE_7_REPORT.md e planejamento/PROGRESS.md.

## G. Git e GitHub

Repositório [Jaovtrsm/Delivery_Local](https://github.com/Jaovtrsm/Delivery_Local), origin em https://github.com/Jaovtrsm/Delivery_Local.git. Branch local integration/perto-mvp. Último commit de implementação e implantação em 244d9face1951dafdd847ae33054249283786657, com árvore limpa antes do fechamento documental. A revisão que inclui este relatório pode ser consultada com `git log -1 --format=%H -- docs/RELATORIO_FINAL_MVP.md`. O registro externo de encerramento contém o HEAD após o commit e o estado final da árvore.

|Commit da execução|Finalidade|
|---|---|
|6b87b20|Integridade do Nodemailer no lockfile|
|d9c0062|Transporte JSON obrigatório nos testes|
|8d76534|Decisões de cancelamento, V9 e histórico|
|dcdcaa8|Identidade e usabilidade dos fluxos|
|f8ac5ef|Configuração, credenciais e integridade do checkout|
|835c759|OpenAPI, Postman e consulta local|
|7ad637a|Diagramas e esquema SQLite|
|36b6e86|Especificação, rastreabilidade e evidências|
|244d9fa|Preparação para hospedagem e backup|

O merge cdb1e72 mantém como ancestrais a master de João em e1025b418a7653a9231a0752ecb39ed4af544393 e a main de Bruno em b488b14d24627c5354fade38dde71ab3aa3c6375. O projeto complementar ficou intacto. A master local ficou em e1025b4. A comparação com a referência local de origin/master permite avanço direto naquele ponto.

O conector do GitHub confirmou master como padrão e a revisão e1025b418a7653a9231a0752ecb39ed4af544393, sem localizar a integração remota. git fetch origin e git ls-remote falharam na conexão a github.com pela porta 443. Não houve sincronização completa. O conector não permite transportar os objetos Git locais preservando seus pais. Sem push, PR ou tag v1.0.0. A instalação validada foi de clone local. A verificação pós-publicação continua pendente.

Inspeção até 244d9fa de 43 commits, 228 árvores e 352 blobs alcançáveis, com extração de texto de PDF e DOCX, busca por nomes de risco, chaves, credenciais, identificadores e contatos. Dois endereços de exemplo em dados simulados e placeholder. Sem indício de credencial real nos padrões usados. Acessos de demonstração históricos permanecem no histórico original. data/, dist/ e node_modules/ estão ignorados. Sem base SQLite, backup ou .env real rastreado. A inspeção automática não exclui conteúdo sensível em imagens e metadados, nem comprova permissão de publicação. É preciso confirmar os direitos sobre os materiais e contribuições antes do envio.

## H. Implantação

Execução local verificada por HTTP. Não há hospedagem pública contratada, URL pública da aplicação ou serviço SMTP ligado. Para a apresentação, usar a demonstração local. A [avaliação de hospedagem](IMPLANTACAO.md) compara Render e Railway e detalha custos consultados, volume persistente, instância única, HTTPS, origem, terminal para o principal, backups externos e restauração. Reavaliar disponibilidade e custo antes de qualquer ativação.

## I. Pendências e riscos

**Bloqueios externos e de ambiente.** Confirmar permissão de Bruno e dos titulares dos materiais para redistribuição pública, pois não foi identificada licença suficiente. Recuperar acesso Git e ao registro npm. Repetir em Node 24, executar npm audit e validar o build padrão. Chrome e Edge falharam na inicialização dos perfis temporários antes do DOM. Faltam homologação das telas e fluxos, Swagger UI oficial, Postman e entrega SMTP real autorizada. Sem evidência de operação sob carga ou HTTPS público.

**Limitações da aplicação.** Uma instância SQLite, contadores por processo com possível concentração atrás de proxy, custo do scrypt a revisar, cadastro duplicado pode indicar conta existente e envio sem fila durável. Com e-mail desligado o usuário não recebe o link de recuperação. A sacola e preferências locais são temporárias. Lojas demonstrativas antigas não têm decisões administrativas retroativas. Definir retenção, resposta a incidentes e rotina de recuperação antes de uso com dados reais. Os ensaios não comprovam conformidade legal.

## J. Procedimentos para reprodução

No PowerShell, a partir de Delivery_Local, conferir o estado sem alterar a base. Atualizar pelo remoto somente depois que a integração estiver publicada e a árvore estiver limpa. Em divergência, interromper para revisão. Não sobrescrever arquivos locais.

```powershell
git status --short --branch
git remote -v
git rev-parse HEAD
```

Depois da publicação confirmada, para atualizar a branch já existente, usar em sequência e interromper em caso de erro.

```powershell
git fetch origin
git switch integration/perto-mvp
git merge --ff-only origin/integration/perto-mvp
```

Para conferir agora sem migrar a base de trabalho, usar um clone local novo. Instalar pelo lockfile. Se a rede estiver indisponível e o cache completo, usar `npm.cmd ci --offline --no-audit --no-fund` no lugar de `npm.cmd ci`. Executar a auditoria em rede disponível.

```powershell
$destino = Join-Path $env:TEMP ("perto-" + [guid]::NewGuid())
git clone --no-local --branch integration/perto-mvp . $destino
if ($LASTEXITCODE) { throw "Falha ao clonar" }
Set-Location -LiteralPath $destino
node -v
npm.cmd -v
npm.cmd ci
npm.cmd ls --depth=0
npm.cmd audit
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
```

Se ocorrer a restrição de leitura já descrita, registrar a falha do padrão e verificar separadamente com `node node_modules/vite/bin/vite.js build --configLoader runner`.

Para homologar no clone descartável, em terminal sem variáveis de produção ou SMTP, iniciar a API para criar a base, conferir a saúde e encerrar com Ctrl+C. Depois, com a API parada, criar o administrador principal pelo terminal. Fornecer os dados somente na entrada protegida.

```powershell
npm.cmd run api
# Após encerrar a API
node api/bootstrap.mjs
npm.cmd run dev:full
```

Se o Vite encontrar a mesma restrição, usar `npm.cmd run api` e `node node_modules/vite/bin/vite.js --configLoader runner` em dois terminais. Abrir [início](http://127.0.0.1:5173/), [saúde](http://127.0.0.1:3001/api/health), [administração](http://127.0.0.1:5173/admin), [solicitação](http://127.0.0.1:5173/estabelecimento), [lojista](http://127.0.0.1:5173/lojista/entrar) e [recuperação](http://127.0.0.1:5173/recuperar-senha). Cumprir a lista da seção E. Para a base existente, parar todos os escritores e guardar cópia integral de data/ em local privado antes de iniciar a API sozinha. Seguir as verificações de backup, migração e restauração do README.

Para a [consulta da API](http://127.0.0.1:8081/), executar `npm.cmd run docs` em outro terminal no mesmo clone. Para a interface Swagger UI oficial, em ambiente com acesso ao pacote, encerrar o leitor, instalar apenas na pasta opcional e reiniciar.

```powershell
npm.cmd install --prefix ./.swagger --ignore-scripts --no-audit --no-fund --no-save --package-lock=false swagger-ui-dist@5.31.0
npm.cmd run docs
```

Para testar o canal local sem e-mail externo, usar `node --test tests/platform.test.mjs`. Somente com autorização específica de conta e destinatário, em ambiente privado, configurar o arquivo ignorado sem sobrescrever outro. Não usar a base demonstrativa com dados de terceiros.

```powershell
git check-ignore .env
if ($LASTEXITCODE -ne 0 -or (Test-Path -LiteralPath .env)) { throw "Verifique a proteção ou o arquivo existente" }
Copy-Item -LiteralPath .env.example -Destination .env
notepad.exe .env
```

Configurar MAIL_MODE=smtp, SMTP_HOST do provedor, SMTP_PORT=465 e SMTP_SECURE=true, SMTP_USER, SMTP_PASS de aplicativo e MAIL_FROM autorizados. No teste local, APP_URL=http://127.0.0.1:5173. Em produção usar HTTPS idêntico a APP_ORIGIN. Não registrar nem enviar valores privados ao Git. Com a API anterior parada, iniciar `node --env-file=.env api/server.mjs` e em outro terminal `npm.cmd run dev`. Verificar recebimento, prazo, reuso e revogação no ambiente autorizado. Encerrar cada processo com Ctrl+C.
