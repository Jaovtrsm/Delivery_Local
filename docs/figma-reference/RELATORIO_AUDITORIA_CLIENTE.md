# Auditoria visual do módulo cliente — Figma × frontend Pertô

## 1. Escopo e método

Comparei as 40 exportações do cliente em cliente/mobile e cliente/desktop com as páginas e estilos presentes em src/. Abri visualmente todas as imagens e consultei src/app/App.tsx, src/features/client/ClientPages.tsx, ClientLayout.tsx, ClientProvider.tsx, componentes de cards/arte e src/styles/tokens.css e client.css.

**Observado nas referências:** composição, conteúdo visível, rótulos e cores das imagens PNG. **Observado no código:** rotas/páginas e elementos implementados. **Inferência:** equivalência de finalidade baseada no conteúdo e na implementação. PNGs não comprovam comportamento interativo do protótipo.

O lote contém 40 telas cliente (28 mobile, 12 desktop). O histórico do arquivo Figma existente no contexto foi usado apenas como referência complementar, sem assumir que todas aquelas telas foram exportadas neste lote.

## 2. Resultado executivo

O frontend cobre os fluxos centrais de exploração, cardápio, produto, sacola, endereço, checkout, histórico, acompanhamento, perfil, autenticação demonstrativa, favoritos e notificações. A cobertura de finalidade não equivale a equivalência visual: a implementação usa modelos mais genéricos, ilustrações emoji no lugar das fotografias, outra navegação e menos estados/campos.

A divergência mais crítica está nas telas [05 Checkout](cliente/mobile/05%20%C2%B7%20Checkout.png), [08 Pagamento](cliente/mobile/08%20%C2%B7%20Pagamento.png) e [D07 Checkout desktop](cliente/desktop/D07%20%C2%B7%20Checkout%20desktop.png): exibem Pix, cartão e dinheiro. A regra aprovada para o MVP é pagamento combinado diretamente com o estabelecimento, sem processamento online. O frontend mostra aviso de pagamento direto e não oferece modalidades integradas, conforme a regra; o Figma precisa ser revisto ou marcado como não aplicável.

A prancha [componentes/Pertô.png](componentes/Pert%C3%B4.png) e as telas usam vermelho #D9362B. Os tokens atuais do frontend usam laranja #F26A2E, cor oficial aprovada no contexto. O frontend está alinhado à identidade conhecida; a divergência está nas referências visuais.

## 3. Divergências por tela

A prioridade indica urgência de revisão visual, não autorização para editar. As divergências abaixo foram observadas comparando PNG e código.

### Cliente mobile

| Referência | Página/componente relacionado | Diferença observada | Prioridade |
|---|---|---|---|
| [01 · Início.png](cliente/mobile/01%20%C2%B7%20In%C3%ADcio.png) | HomePage, ClientLayout, EstablishmentCard, FoodArtwork | Figma tem fotos, oferta/cupom, busca maior e navegação inferior com 4 itens. Frontend tem emojis, sem promoção e navegação com 5 itens. | Alta |
| [02 · Cardápio.png](cliente/mobile/02%20%C2%B7%20Card%C3%A1pio.png) | EstablishmentPage, ProductCard | Figma tem foto de capa, horário, mínimo, categorias e produtos com fotos; frontend usa emoji e omite horário e mínimo. | Alta |
| [03 · Produto.png](cliente/mobile/03%20%C2%B7%20Produto.png) | ProductPage, FoodArtwork | Foto virou emoji; seleção de adicionais usa checkbox em vez de controles circulares; observação é textarea sempre visível; faltam informações de porção/alergênicos da referência. | Alta |
| [04 · Sacola.png](cliente/mobile/04%20%C2%B7%20Sacola.png) | CartPage | Figma inclui personalização, cupom e prazo; frontend não tem cupom nem personalização dentro da sacola e posiciona o resumo em card distinto. | Média |
| [05 · Checkout.png](cliente/mobile/05%20%C2%B7%20Checkout.png) | CheckoutPage | Figma oferece Pix; conflito com regra aprovada. Frontend informa pagamento direto, sem modalidade integrada. Prazo de entrega não aparece no checkout. | Crítica — Figma |
| [06 · Endereços.png](cliente/mobile/06%20%C2%B7%20Endere%C3%A7os.png) | AddressBookPage | Figma permite escolher e confirmar por CTA; frontend seleciona imediatamente ao tocar no cartão. Composição do endereço selecionado difere. | Média |
| [07 · Novo endereço.png](cliente/mobile/07%20%C2%B7%20Novo%20endere%C3%A7o.png) | AddressFormPage | Figma agrupa bairro/cidade e mostra prévia. Frontend separa os campos e não mostra a prévia. | Média |
| [08 · Pagamento.png](cliente/mobile/08%20%C2%B7%20Pagamento.png) | CheckoutPage | Tela separada oferece Pix/cartão/dinheiro e método selecionado; frontend corretamente não tem tela/modalidade de pagamento integrado. | Crítica — Figma |
| [09 · Pedido recebido.png](cliente/mobile/09%20%C2%B7%20Pedido%20recebido.png) | OrderTrackingPage, StatusTimeline | Figma inclui “Aceito” e acesso à área do lojista; fluxo aprovado define quatro estados e frontend usa esses quatro. CTA e dados de prazo também divergem. | Alta |
| [10 · Em preparação.png](cliente/mobile/10%20%C2%B7%20Em%20prepara%C3%A7%C3%A3o.png) | OrderTrackingPage, StatusTimeline | Figma mostra previsão/horário e botão para simular avanço; frontend não mostra ETA e avança status automaticamente na demonstração. | Alta |
| [11 · Saiu para entrega.png](cliente/mobile/11%20%C2%B7%20Saiu%20para%20entrega.png) | OrderTrackingPage, StatusTimeline | Mapa/rota ilustrativa do Figma não existe; frontend mostra orientação textual e não usa integração de mapa. | Média |
| [12 · Pedido entregue.png](cliente/mobile/12%20%C2%B7%20Pedido%20entregue.png) | OrderTrackingPage | Figma tem ação de avaliar; frontend não implementa avaliação nem destino para essa ação. | Alta |
| [13 · Perfil.png](cliente/mobile/13%20%C2%B7%20Perfil.png) | ProfilePage, ClientLayout | Figma usa saudação e cartões de atalhos; frontend mostra cartão de perfil simples e links em lista. | Média |
| [14 · Entrar.png](cliente/mobile/14%20%C2%B7%20Entrar.png) | LoginPage | Figma inclui CTA “Explorar sem entrar”; frontend não tem esse CTA, embora a home seja pública e não exija login. | Baixa |
| [15 · Criar conta.png](cliente/mobile/15%20%C2%B7%20Criar%20conta.png) | CreateAccountPage | Campos principais coincidem; frontend não inclui nota de termos/uso e não reproduz os dados de exemplo preenchidos. | Média |
| [16 · Meus pedidos.png](cliente/mobile/16%20%C2%B7%20Meus%20pedidos.png) | OrdersPage | Figma oferece “Pedir de novo” e “Avaliar”; frontend lista pedidos demonstrativos sem essas ações e inicia sem pedidos. | Alta |
| [17 · Favoritos.png](cliente/mobile/17%20%C2%B7%20Favoritos.png) | FavoritesPage, EstablishmentCard | Finalidade existe; Figma usa cards compactos com fotos e ação salvar/remover; frontend usa card genérico, emoji e coração. | Média |
| [18 · Busca.png](cliente/mobile/18%20%C2%B7%20Busca.png) | SearchPage, EstablishmentCard | Figma usa chips de categoria e encaminha para filtros; frontend mantém controles inline com seletor e checkboxes. Cards e composição diferem. | Média |
| [19 · Filtros.png](cliente/mobile/19%20%C2%B7%20Filtros.png) | SearchPage | Não existe página/rota independente. Categoria, avaliação e prazo estão embutidos na busca; não reproduzem a hierarquia e CTA fixo da referência. | Média |
| [20 · Notificações.png](cliente/mobile/20%20%C2%B7%20Notifica%C3%A7%C3%B5es.png) | NotificationsPage | Figma mostra promoções e descoberta de lojas; frontend deriva notificações apenas de pedidos/status locais. | Média |
| [21 · Avaliação.png](cliente/mobile/21%20%C2%B7%20Avalia%C3%A7%C3%A3o.png) | Não existe página relacionada | Não há página/componente de avaliação no frontend. | Alta |
| [22 · Sacola vazia.png](cliente/mobile/22%20%C2%B7%20Sacola%20vazia.png) | CartPage, EmptyState | Estado vazio existe, mas Figma tem painel de destaque e retorno à loja; frontend usa EmptyState genérico e link para início. | Média |
| [23 · Erro de conexão.png](cliente/mobile/23%20%C2%B7%20Erro%20de%20conex%C3%A3o.png) | Não existe página relacionada | Não há estado de erro de conexão nem ação de tentar novamente. | Média |
| [24 · Dados pessoais.png](cliente/mobile/24%20%C2%B7%20Dados%20pessoais.png) | ProfilePage | Edição existe inline no perfil; não existe página dedicada com resumo de privacidade e CTA de retorno. | Média |
| [27 · Forno da Vila.png](cliente/mobile/27%20%C2%B7%20Forno%20da%20Vila.png) | EstablishmentPage, ProductCard | A rota dinâmica representa a loja, mas falta fotografia, horário, mínimo e composição específica do Figma. | Alta |
| [28 · Sabor da Terra.png](cliente/mobile/28%20%C2%B7%20Sabor%20da%20Terra.png) | EstablishmentPage, ProductCard | Template genérico com emoji; faltam fotos, horário, mínimo e tratamento editorial da loja. | Alta |
| [29 · Verde & Grão.png](cliente/mobile/29%20%C2%B7%20Verde%20%26%20Gr%C3%A3o.png) | EstablishmentPage, ProductCard | Template genérico com emoji; faltam fotos, dados operacionais e composição de catálogo específica. | Alta |
| [30 · Trocar estabelecimento.png](cliente/mobile/30%20%C2%B7%20Trocar%20estabelecimento.png) | ProductPage, ConfirmDialog | Regra e escolhas coincidem; Figma é página de confirmação, frontend é diálogo modal sobre o produto. | Média |

### Cliente desktop

| Referência | Página/componente relacionado | Diferença observada | Prioridade |
|---|---|---|---|
| [25 · Início desktop.png](cliente/desktop/25%20%C2%B7%20In%C3%ADcio%20desktop.png) | HomePage, ClientLayout | Figma tem hero fotográfico, promoção e cards com fotos; frontend tem gradiente/emoji, sem oferta e cards de outra composição. | Alta |
| [D01 · Quintal Burger desktop.png](cliente/desktop/D01%20%C2%B7%20Quintal%20Burger%20desktop.png) | EstablishmentPage, ProductCard | Grade aproximada existe; faltam fotos, metadados operacionais e cabeçalho editorial. | Alta |
| [D02 · Forno da Vila desktop.png](cliente/desktop/D02%20%C2%B7%20Forno%20da%20Vila%20desktop.png) | EstablishmentPage, ProductCard | Fotos e composição do catálogo do Figma foram substituídas por grade genérica e emoji. | Alta |
| [D03 · Sabor da Terra desktop.png](cliente/desktop/D03%20%C2%B7%20Sabor%20da%20Terra%20desktop.png) | EstablishmentPage, ProductCard | Fotos e hierarquia própria da loja não são reproduzidas. | Alta |
| [D04 · Verde & Grão desktop.png](cliente/desktop/D04%20%C2%B7%20Verde%20%26%20Gr%C3%A3o%20desktop.png) | EstablishmentPage, ProductCard | Faltam fotos, horário/mínimo e composição de catálogo do Figma. | Alta |
| [D05 · Produto desktop.png](cliente/desktop/D05%20%C2%B7%20Produto%20desktop.png) | ProductPage, FoodArtwork | Duas colunas existem; foto virou emoji e diferem card de observação, controles e tipografia. | Alta |
| [D06 · Sacola desktop.png](cliente/desktop/D06%20%C2%B7%20Sacola%20desktop.png) | CartPage | Separação itens/resumo existe; Figma também tem cartão de loja/prazo, personalização e cupom. | Média |
| [D07 · Checkout desktop.png](cliente/desktop/D07%20%C2%B7%20Checkout%20desktop.png) | CheckoutPage | Modalidades Pix/cartão/dinheiro conflitam com regra aprovada; frontend informa pagamento direto. Seleção de endereço e resumo também diferem. | Crítica — Figma |
| [D08 · Acompanhar pedido desktop.png](cliente/desktop/D08%20%C2%B7%20Acompanhar%20pedido%20desktop.png) | OrderTrackingPage, StatusTimeline | Figma mostra pagamento, acesso do lojista e status “Aceito”; frontend não mostra modalidade, não tem ação do lojista e mantém quatro estados aprovados. | Alta |
| [D09 · Trocar estabelecimento desktop.png](cliente/desktop/D09%20%C2%B7%20Trocar%20estabelecimento%20desktop.png) | ProductPage, ConfirmDialog | Confirmação e decisões coincidem; diferem composição do modal e posição do resumo. | Baixa |
| [D10 · Meus pedidos desktop.png](cliente/desktop/D10%20%C2%B7%20Meus%20pedidos%20desktop.png) | OrdersPage | Histórico existe, mas Figma mostra anteriores e “Pedir novamente”; frontend mostra pedidos da simulação e não repete pedido. | Média |
| [D11 · Perfil desktop.png](cliente/desktop/D11%20%C2%B7%20Perfil%20desktop.png) | ProfilePage | Figma divide edição e atalhos em duas colunas; frontend é uma coluna estreita com cartão e links. | Média |

## 4. Auditoria transversal

### Cores e tipografia

- **Confirmado na prancha componentes/Pertô.png:** primária #D9362B; texto #202A25; secundária #69736D; sucesso #E8F3E9; fundo #FAFAF7.
- **Confirmado em src/styles/tokens.css:** primária #F26A2E e os outros tokens equivalentes (diferença de caixa hexadecimal não altera cor). A cor do frontend corresponde à identidade aprovada no contexto; a referência Figma exportada diverge.
- Inter aparece na prancha e é importada pelo frontend. A escala visual não corresponde inteiramente à escala anotada na prancha.
- A prancha anota espaçamentos 4/8/12/16/20/28/32, toque mínimo 44 px e cantos 12–20 px. Tokens frontend têm 4/8/12/16/24/32/48; botões/inputs têm altura mínima 48/50 px. Há diferença de escala; os controles excedem o mínimo de toque anotado.

### Imagens, componentes e responsividade

- **Confirmado:** referências usam fotografias nos banners/cards; src/features/client/components/FoodArtwork.tsx renderiza emojis para loja e produto. A diferença aparece em home, lojas, produto e cards da sacola.
- Componentes reutilizáveis no frontend: ClientLayout, EstablishmentCard, ProductCard, ConfirmDialog, StatusTimeline, Button, Input, Card, Badge, Container e EmptyState.
- Elementos visuais nas referências que podem orientar componentes compartilhados: card de loja/favorito, linha de produto com foto, seletor de adicionais, resumo fixo mobile, seletor de endereço, alertas e banner de promoção. É recomendação, não afirmação de instâncias do Figma.
- Exportações mobile têm 390 × 844 px; desktop, 1280 px de largura. Frontend usa breakpoints 700/950 px, menu inferior no mobile e grades com menos colunas. No Figma há composições distintas por dispositivo; frontend adapta os mesmos componentes e não reproduz algumas estruturas.
- **Não verificado:** comportamento entre breakpoints, rolagem, colisão de conteúdo e acessibilidade em navegador; capturas fixas não bastam para isso.

## 5. Lacunas do frontend

Confirmadas pela ausência de rota/componente em src/app/App.tsx:

1. Avaliação de pedido (21 e CTAs em 12/16).
2. Tela autônoma de filtros (19; hoje os filtros estão embutidos na busca).
3. Erro de conexão com ação de repetir (23).
4. Ação “pedir novamente” no histórico.
5. Promoções/cupom em home e sacola; confirmar se pertencem ao escopo.
6. Fotografia e dados operacionais das lojas onde aparecem no Figma.
7. Página própria de dados pessoais; hoje os campos são editados no perfil.
8. A recuperação de senha existe somente como fluxo local no frontend e não tem PNG correspondente neste lote.

## 6. Conflitos e hipóteses pendentes

- **Pagamento (05, 08, D07, D08):** Figma apresenta modalidade online; regra vigente determina negociação direta. O frontend segue a regra.
- **Status (09, 10, 11, D08):** Figma inclui “Aceito”, CTAs para simular avanço e acesso de lojista. A sequência aprovada contém quatro status, sem controle de status na área cliente. Confirmar intenção de protótipo e atualizar telas.
- **Cupom/promoções (01, 04, 20, 25, D06, D07):** imagens mostram código promocional/desconto. Escopo e regra não confirmados; não assumir implementação.
- **Cores:** Figma usa vermelho e frontend laranja. A identidade oficial conhecida é laranja; se essa aprovação segue vigente, alinhar Figma.
- **Hipóteses que precisam de equipe/inspeção manual:** o significado dos botões “Simular”; se “Aceito” é status ou mensagem; se promoção, avaliação, pedido mínimo e CTA “Pedir novamente” pertencem ao MVP; se lojas devem ter conteúdo editorial próprio. PNG não confirma protótipo conectado, foco, validação, estados de erro/carregamento nem destino de navegação.

## 7. Recomendações por ordem

1. Resolver o fluxo de pagamento no Figma conforme regra vigente, sem copiar modalidades online para o frontend.
2. Alinhar a primária do Figma com a identidade laranja aprovada, se a decisão continuar válida.
3. Confirmar status “Aceito”, controles demonstrativos e CTAs por perfil.
4. Confirmar escopo de cupom, promoção, avaliação, pedido mínimo e repetir pedido.
5. Revisar composição da home, loja, produto e sacola; priorizar fotos autorizadas e dados visuais necessários.
6. Decidir se filtros, endereços e dados pessoais serão telas próprias ou interações integradas.
7. Revisar layouts em larguras intermediárias; referências fixas não permitem validar esses pontos.

Nenhuma correção visual ou funcional foi aplicada. As recomendações são para revisão da equipe.
