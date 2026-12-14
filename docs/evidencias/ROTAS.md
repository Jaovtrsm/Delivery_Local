# Operações REST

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
