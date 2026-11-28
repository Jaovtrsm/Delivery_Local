# Pertô — Relatório de revisão integrada do módulo cliente

**Escopo:** revisão visual e funcional do frontend do cliente, com dados demonstrativos locais. Nenhuma alteração foi feita no Figma ou nos módulos de lojista, plataforma ou logística.

## Resumo

As telas do cliente foram reorganizadas por área, os principais fluxos foram mantidos e a composição visual recebeu uma atualização responsiva alinhada às referências disponíveis e à identidade oficial laranja do Pertô. Como não há fotografias de estabelecimentos ou produtos nos assets do projeto, imagens emoji foram substituídas por ilustrações SVG locais, identificadas na própria interface como demonstrativas. Não foram instaladas dependências.

## Páginas revisadas

- Descoberta: início, busca, filtros, cardápio do estabelecimento e produto.
- Pedido: sacola vazia e preenchida, checkout, lista/histórico, acompanhamento e avaliação demonstrativa.
- Conta: lista e formulário de endereços, perfil, dados pessoais, favoritos, notificações, entrada, criação de conta, recuperação de senha e estado de conexão demonstrativo.
- Layout compartilhado: cabeçalho desktop, endereço selecionado, sacola, navegação mobile e componentes de navegação.

Rotas principais incluem `/`, `/buscar`, `/filtros`, `/estabelecimentos/:establishmentId`, `/produtos/:productId`, `/sacola`, `/checkout`, `/enderecos`, `/pedidos`, `/pedidos/:orderId`, `/avaliar/:orderId`, `/perfil`, `/perfil/dados`, `/favoritos`, `/notificacoes`, `/entrar`, `/criar-conta`, `/recuperar-senha` e `/erro-conexao`.

## Implementado e ajustado visualmente

- Separação das telas em `DiscoveryPages.tsx`, `OrderPages.tsx` e `AccountPages.tsx`; remoção do antigo arquivo monolítico `ClientPages.tsx` após migrar as telas e acrescentar as páginas de filtros, avaliação, dados pessoais e erro de conexão.
- Home responsiva com busca, categorias, faixa editorial sem desconto/cupom prometido e cards de estabelecimentos.
- Busca conectada aos mocks; filtros aplicáveis por categoria, avaliação demonstrativa e prazo demonstrativo; estados sem resultados e limpeza.
- Cabeçalho de loja com disponibilidade, descrição, avaliações e informações operacionais já presentes nos mocks; o componente de horário só aparece se existir dado válido. O mock atual não fornece horário.
- Produtos com ilustrações SVG locais, adicional opcional, quantidade, observação e indisponibilidade explícita.
- Sacola com personalização, remoção, quantidades, resumo, vazia e regra de estabelecimento único com confirmação antes da substituição.
- Endereços com seleção, cadastro, edição, remoção, validação obrigatória e persistência no armazenamento local existente.
- Checkout com endereço, produtos e valores e aviso explícito de pagamento combinado diretamente. Não há métodos de pagamento online nem processamento financeiro.
- Acompanhamento com os quatro estados aprovados e estado alternativo de cancelamento. O status “Aceito” não foi incluído. Não há mapa ou GPS funcional.
- Histórico com acompanhamento e ação demonstrativa de pedir novamente. Repetir pedido preserva a sacola atual se a pessoa cancelar a troca de estabelecimento; indisponibilidade de produto/adicional impede a reconstrução incompleta.
- Perfil e dados pessoais demonstrativos; senha de entrada/cadastro não é persistida. Recuperação de senha é apenas visual e não envia e-mail.
- Favoritos mantidos. Notificações locais derivadas dos pedidos podem ser marcadas como lidas.
- Avaliação local demonstrativa por pedido, sem publicar, moderar ou enviar dados a serviços externos.
- Estado de erro de conexão explica que os dados são locais e a ação de tentar novamente não simula contato com servidor.
- Tokens oficiais preservados: laranja `#F26A2E`, texto `#202A25`, secundário `#69736D`, fundo `#FAFAF7`, sucesso `#E8F3E9`, Inter. A marca SVG mantém o conceito de “P” integrado a marcador. O vermelho das referências não foi aplicado.
- CSS do cliente substituído por uma folha organizada por área e breakpoints para telas compactas, mobile, tablet e desktop, com ajustes para navegação fixa, áreas de toque, foco visível e movimento reduzido.

## Funcionalidades preservadas e estado demonstrativo

- Catálogo, busca, filtros, cardápio, personalização, sacola, regra de uma loja, endereços, checkout, criação e consulta de pedidos, perfil, favoritos e autenticação demonstrativa continuam usando mocks locais.
- Persistência existente em `localStorage` foi preservada. A leitura preenche `reviews` e `readNotificationIds` quando encontra dados antigos sem esses campos, sem limpar os demais dados existentes.
- O serviço mock continua atualizando estados demonstrativos localmente. Isso não equivale a uma atualização por estabelecimento nem a rastreamento real.
- Dados de avaliação, avaliações de loja, distâncias, taxas, valores mínimos e prazos exibidos são fictícios do mock. A interface inclui avisos nos contextos relevantes.
- Nenhum pedido real, pagamento, conexão remota, autenticação, e-mail, push ou integração externa foi implementado.

## Arquivos alterados, criados ou removidos

**Criados:**

- `src/features/client/AccountPages.tsx`
- `src/features/client/DiscoveryPages.tsx`
- `src/features/client/OrderPages.tsx`
- `src/features/client/components/PageTitle.tsx`
- `docs/RELATORIO_IMPLEMENTACAO_MODULO_CLIENTE.md`

**Alterados:**

- `src/app/App.tsx`
- `src/assets/brand/logo.svg`
- `src/components/ui/Icon.tsx`
- `src/data/mock/clientDefaults.ts`
- `src/data/mock/establishments.ts`
- `src/features/client/ClientLayout.tsx`
- `src/features/client/ClientProvider.tsx`
- `src/features/client/components/EstablishmentCard.tsx`
- `src/features/client/components/FoodArtwork.tsx`
- `src/features/client/components/ProductCard.tsx`
- `src/features/client/components/StatusTimeline.tsx`
- `src/features/client/types.ts`
- `src/services/clientStorage.ts`
- `src/styles/client.css`

**Removido:**

- `src/features/client/ClientPages.tsx`, substituído pelos três módulos de páginas acima.

Não houve mudança de dependências ou configuração global. O diretório não contém Git metadata; por isso, não foi possível validar a lista usando `git status`.

## Validação executada

- `npm.cmd run typecheck` — passou após corrigir imports e referências não utilizadas.
- `npm.cmd run build -- --configLoader runner` — passou; Vite produziu o bundle de produção.
- Servidor de desenvolvimento iniciado por `npm.cmd run dev -- --configLoader runner --host 127.0.0.1`.
- Smoke test HTTP: as 20 rotas de cliente listadas na sessão de validação responderam `200`; os módulos React das três áreas, layout, provider e CSS também responderam `200` ao serem servidos pelo Vite.
- Busca no código do cliente não encontrou emojis na faixa examinada nem URLs de imagem externas ou caminhos locais de imagem em cards/produtos. A arte é SVG inline dentro do componente.

## Limitações e pendências

- Não há ferramenta de navegador/automação visual disponível nesta sessão. Não foi possível abrir a aplicação em viewports de 390 px, tablet e 1280 px, nem executar cliques reais nas jornadas. O smoke test HTTP confirma o shell e a transformação/entrega dos módulos, mas não substitui inspeção visual nem testes interativos.
- Não existem fotografias licenciadas no projeto. As SVG são placeholders ilustrativos e não substituem fotos reais do Figma; a equipe deverá fornecer/autorizar imagens para uma reprodução visual mais próxima.
- Não existe dado de horário de funcionamento nos mocks atuais; o campo segue condicional e não inventa um horário.
- O critério operacional para cancelamento no estado “Recebido” continua sendo uma decisão técnica/de negócio pendente. A demonstração permite cancelamento enquanto o status atual ainda é “Recebido”; não define prazo ou outro gatilho.
- A avaliação fica armazenada localmente, mas elegibilidade, publicação e moderação continuam sem definição; não é exibida como avaliação pública da loja.
- Não foram alterados o avanço automático do pedido mock existente nem outras regras de demonstração já presentes, além de evitar um status “Aceito” separado. O avanço local não representa confirmação operacional do lojista.

## Decisões que dependem da equipe

1. Definir o critério e o momento limite para cancelamento automático em “Recebido”.
2. Definir se avaliação fará parte do MVP e quais serão elegibilidade, publicação e moderação.
3. Fornecer fotografias licenciadas e respectivas associações a lojas/produtos.
4. Confirmar valores, avaliações, distâncias, taxas, pedido mínimo e prazos demonstrativos antes de qualquer apresentação como dado real.
5. Confirmar se o avanço automático temporizado dos pedidos mock continua desejado para a demonstração acadêmica.

## Resultado

A base visual e as rotas do cliente foram revisadas e compilam. A validação estática e o smoke test HTTP passaram; ainda falta validação visual e interativa real em navegador. As limitações acima devem ser consideradas antes de declarar a experiência pronta para apresentação ou integrar serviços reais.
