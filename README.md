# Pertô

Fundação do front-end para a plataforma web responsiva de delivery local.

## Requisitos

- Node.js compatível com Vite 6.
- npm.

## Comandos

```sh
npm.cmd install
npm.cmd run dev
npm.cmd run typecheck
npm.cmd run build
npm.cmd run preview
```

No PowerShell deste ambiente, use `npm.cmd` porque a política local bloqueia `npm.ps1`.

## Estrutura

- `src/app/` — aplicação e rotas.
- `src/components/ui/` — componentes compartilhados.
- `src/features/` — áreas de cliente, estabelecimento e administração da plataforma.
- `src/data/mock/` — dados fictícios para demonstração local.
- `src/services/` — fronteira preparada para futuros adaptadores de API.
- `src/styles/` — tokens e estilos reutilizáveis.
- `src/assets/` — logo e recursos locais.
- `docs/` — documentação do Projeto Integrador.

A rota inicial apresenta a tela de validação da identidade visual e dos componentes. Esta etapa não implementa regras de negócio, autenticação real, API, banco de dados, e-mail ou pagamentos.
