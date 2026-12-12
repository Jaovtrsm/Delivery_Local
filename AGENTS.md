# Repository Guidelines

## Project Structure & Module Organization

The application uses React, TypeScript, and Vite. Keep application code in `src/`: `app/` for routing and shell, `components/ui/` for shared presentation components, and `features/` grouped by user area (`client/`, `merchant/`, and `platform-admin/`). Keep local demonstration data in `data/mock/`, future API adapters in `services/`, design tokens and CSS in `styles/`, and local brand assets in `assets/`. Keep project documents in `docs/`; do not replace or duplicate them.

## Build, Test, and Development Commands

Run commands from the repository root and use the npm scripts defined in `package.json`:

- `npm.cmd install` — install dependencies in PowerShell on this Windows setup.
- `npm.cmd run dev` — start the local Vite development server.
- `npm.cmd run typecheck` — check TypeScript project references.
- `npm.cmd run build` — type-check and create the production build in `dist/`.
- `npm.cmd run preview` — serve the production build locally.

## Coding Style & Naming Conventions

Use strict TypeScript, React function components, and named exports for shared UI components. Keep component styles in the organized CSS files under `src/styles/` and reuse CSS custom properties from `tokens.css`. Use descriptive PascalCase component filenames and avoid introducing a second styling system without a project decision. No formatter or linter is configured yet.

## Testing Guidelines

No automated test framework is configured yet. When a test framework is approved and added, cover focused behavior with its conventional test naming pattern and document targeted and full-suite commands. Do not assume a coverage threshold. For the foundation, validate TypeScript/build output and manually check the initial route and responsive CSS breakpoints.

## Commit & Pull Request Guidelines

No Git history is available in this directory, so no existing commit convention can be inferred. Use concise, imperative commit subjects that describe one change. Pull requests should summarize the change and its rationale, link related issues when relevant, list validation performed, and include screenshots for visual changes.

## Security & Configuration

Keep credentials and local-only configuration out of version control. If the application needs environment variables, document their names and safe setup in an example file without real secrets.
