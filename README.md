# Barbershop

Agendamento online para barbearias, salões e estúdios: o cliente escolhe serviço, profissional e horário livre sem criar conta; a equipe gerencia tudo num painel. Feito para ser personalizado por estabelecimento (marca, cores, horários).

> Em desenvolvimento.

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

Regras de negócio em [`docs/regras-de-agendamento.md`](docs/regras-de-agendamento.md).
