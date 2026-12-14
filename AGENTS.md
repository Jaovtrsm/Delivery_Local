# Pertô | Engenharia

Trabalhar somente no escopo autorizado. Conferir branch e git status antes de começar. A integração em integration/perto-mvp preserva os históricos de João Victor e de Bruno Jeronimo. Não editar o repositório de referência nem master, reescrever histórico ou publicar sem autorização. Conferir o AGENTS.md do workspace quando presente.

- Cliente React com TypeScript estrito em src/features e src/components/ui. Preservar exports nomeados, CSS compartilhado, tokens e navegação. Usar src/services/api.ts e tratar falhas explicitamente.
- API HTTP nativa e modular em api/. Ver app.mjs para rotas e perfis. Validar titularidade e entradas no servidor. Atualizar docs/openapi.json quando o contrato mudar.
- SQLite em data/ com WAL. Aplicar mudanças por versões ordenadas em api/database/. Nunca apagar dados para corrigir migração. Antes de migrar, parar escritores e garantir backup verificado. Ler o procedimento de restauração no README.
- Não gravar tokens ou dados pessoais em Web Storage, logs ou testes. Sessões opacas por cookie e hash no SQLite. Nunca versionar banco, backup, segredo, dados reais ou arquivo de ambiente.
- Node 24 como alvo, 26 provisório. npm.cmd ci com lock existente. npm.cmd run dev:full para desenvolvimento. npm.cmd run typecheck, npm.cmd run build e npm.cmd test antes dos commits pertinentes. Testes node:test com cópias e bancos descartáveis, sem abrir a base local. Para alterações visuais, conferir mobile e desktop.
- Revisar o diff staged e credenciais, registrar evidências, riscos e limitações. Usar mensagens concisas por responsabilidade. Preservar documentos e imagens existentes. Não antecipar fases.
