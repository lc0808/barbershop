# Barbershop

Agendamento online para barbearias, salões e estúdios: o cliente escolhe serviço, profissional e horário livre sem criar conta; a equipe gerencia tudo num painel. Feito para ser personalizado por estabelecimento (marca, cores, horários).

> Projeto pessoal, no ar em <https://barbershop-lucasvieirac-dev.vercel.app/>.

## Stack

Monorepo pnpm + Turborepo · TypeScript · Fastify · PostgreSQL + Drizzle · React + Vite + Tailwind · Vitest + Playwright

```
apps/api            API REST (Fastify)
apps/web            Site público e painel (React)
packages/contracts  Schemas e tipos compartilhados da API
packages/core       Regras puras de agenda (cálculo de horários livres)
```

## Rodando localmente

Requer Node 22+ e pnpm (versão fixada em `packageManager`; `corepack enable` resolve).

```bash
pnpm install
pnpm dev       # api em :3000, web em :5173
pnpm test
pnpm lint && pnpm typecheck && pnpm build
```

Para ver o site com dados: rode `pnpm --filter @barbershop/api db:seed` uma vez e depois `pnpm dev`; abra http://localhost:5173. O site lê a API de `VITE_API_URL` ([`apps/web/.env.example`](apps/web/.env.example)); a API só aceita a origem de `CORS_ORIGIN`.

### Testes E2E

```bash
pnpm --filter @barbershop/web exec playwright install chromium   # uma vez
pnpm --filter @barbershop/web e2e
SCREENSHOT_DIR=/caminho/prints pnpm --filter @barbershop/web e2e   # também salva prints
```

O Playwright sobe a API na porta 3100 com um PGlite novo e a barbearia de demonstração, e o site na 5174 — não conflita com o `pnpm dev`. Cobre o fluxo completo (agendar, remarcar, cancelar, conflito de horário) e, em 360/768/1440 px, falha com rolagem horizontal ou violação de acessibilidade (axe).

### Banco de dados

Sem `DATABASE_URL`, a API usa um Postgres embutido (PGlite) gravado em `apps/api/.data/` — não precisa instalar nada. Para popular uma barbearia de demonstração:

```bash
pnpm --filter @barbershop/api db:seed
```

Em produção, defina `DATABASE_URL` (ex.: Neon); as migrations rodam ao subir a API. Variáveis em [`apps/api/.env.example`](apps/api/.env.example) e rotas em [`docs/api.md`](docs/api.md).

Regras de negócio em [`docs/regras-de-agendamento.md`](docs/regras-de-agendamento.md).
