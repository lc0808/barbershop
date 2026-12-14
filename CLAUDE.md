# Barbershop — Agendamento online

> Nome comercial ainda não definido — "Barbershop" é o nome do repositório.

Sistema de agendamento para **um** estabelecimento por instalação (barbearia, salão, estética). O cliente escolhe serviço, profissional, dia e horário livre e confirma com nome e WhatsApp, sem criar conta. O dono/equipe gerencia agenda, serviços, profissionais e horários num painel. **Sem pagamento online** (o acerto é presencial). Pensado como **modelo revendável**: marca, cores, contatos e textos do estabelecimento vêm de configuração, nunca do código.

Prioridades, nesta ordem: **nunca marcar dois clientes no mesmo horário → agenda correta no fuso do estabelecimento → facilidade de uso no celular**.

> Responda e escreva documentação em **português**. Código e commits em **inglês** (conventional commits).

---

## Tech Stack

| Camada    | Tecnologia                                                                                  |
| --------- | ------------------------------------------------------------------------------------------- |
| Monorepo  | pnpm workspaces + Turborepo                                                                 |
| Linguagem | TypeScript (`strict`, `exactOptionalPropertyTypes`), ESM, Node 22 LTS                       |
| API       | Fastify 5, REST JSON, validação com Zod (schemas compartilhados)                            |
| Banco     | PostgreSQL + Drizzle ORM (migrations versionadas em `apps/api/drizzle/`)                    |
| Auth      | Só para a equipe: e-mail + senha (argon2), sessão em cookie `httpOnly`/`Secure`/`SameSite`  |
| Web       | React 19, Vite, React Router, TanStack Query, Tailwind 4, React Hook Form + Zod             |
| Datas     | Instantes em UTC no banco; cálculo de agenda no fuso do estabelecimento (`@date-fns/tz`)    |
| Logs      | Pino                                                                                        |
| Testes    | Vitest (unit), integração da API contra Postgres real em memória (PGlite), Playwright (E2E) |
| Qualidade | ESLint (typescript-eslint), Prettier, GitHub Actions (lint, typecheck, test, build)         |
| Deploy    | `apps/web` na Vercel, `apps/api` no Render, Postgres gerenciado (ex.: Neon)                 |

---

## Estrutura do Projeto

```
apps/
├── api/                        # Fastify
│   ├── src/
│   │   ├── server.ts           # Bootstrap: env, logger, listen. Sem regra
│   │   ├── app.ts              # buildApp(deps): rotas + DI manual (testes usam este)
│   │   ├── config/env.ts       # Variáveis de ambiente validadas com Zod
│   │   ├── domain/             # Regras puras (ver packages/core para as compartilhadas)
│   │   ├── application/        # Casos de uso: BookingService, ScheduleService, AuthService...
│   │   ├── infra/              # db (Drizzle), repositórios, Clock, logger, envio de mensagens
│   │   └── http/               # Rotas finas: valida (Zod) → caso de uso → resposta
│   ├── drizzle/                # Migrations geradas
│   └── tests/{unit,integration}/
└── web/                        # React
    └── src/
        ├── app/                # Rotas, providers, layout
        ├── features/           # booking/ (público), admin/ (painel), auth/
        ├── components/ui/      # Componentes base (tema vindo da configuração da marca)
        ├── lib/                # Cliente HTTP tipado, datas, formatação
        └── test/
packages/
├── contracts/                  # CONTRATO da API — schemas Zod de request/response + tipos + ErrorCode
└── core/                       # Regras puras compartilhadas: cálculo de horários livres, durações
docs/
├── api.md                      # Endpoints, payloads, erros
├── regras-de-agendamento.md    # Regras oficiais de negócio
├── personalizacao.md           # Como configurar um novo cliente (marca, cores, horários)
└── changelog.md
specs/                          # Ver "Spec-Driven Development"
```

---

## Comandos

```bash
pnpm install
pnpm dev                       # api + web em paralelo (turbo)
pnpm test                      # todos os pacotes
pnpm --filter api test -- tests/unit/domain/slots.test.ts
pnpm lint && pnpm typecheck
pnpm build
pnpm --filter api db:generate  # gera migration a partir do schema Drizzle
pnpm --filter api db:migrate
```

---

## Regras de Arquitetura

- **Sem conflito de horário, garantido pelo banco:** a checagem em código não basta (duas requisições simultâneas). A tabela de agendamentos tem restrição de exclusão (`EXCLUDE USING gist` por profissional + intervalo) para agendamentos ativos; violação vira `ErrorCode.SLOT_TAKEN`.
- **Tempo:** instantes guardados em `timestamptz` (UTC). Horário de funcionamento é expresso em hora local + fuso do estabelecimento (IANA, ex.: `America/Sao_Paulo`). Proibido `Date.now()`/`new Date()` direto em domínio e casos de uso — `Clock` injetado.
- **Horários livres** = funcionamento do profissional − folgas/bloqueios − agendamentos ativos − antecedência mínima, fatiados pela duração do serviço. Função pura em `packages/core`, usada pela API (fonte da verdade) e pelo front (só exibição).
- **Servidor autoritativo:** o front nunca decide se um horário está livre; a API revalida tudo ao confirmar.
- **Contrato único:** request/response e `ErrorCode` vivem em `packages/contracts`; API e web importam de lá. Mudou o contrato → atualizar `docs/api.md` na mesma entrega.
- **Domínio puro:** `domain/` e `packages/core` não importam Fastify, Drizzle, `infra/` nem `application/` (regra no ESLint).
- **Rotas finas:** nenhuma regra de negócio em `http/`.
- **Autorização:** rotas `/admin/*` exigem sessão; checagem no caso de uso, não só na rota.
- **Cliente sem conta:** o agendamento devolve um token secreto (link de gerenciar/cancelar). Nunca expor telefone/nome de clientes em rotas públicas.
- **Configuração da marca** (nome, logo, cores, contatos, endereço, fuso) fica no banco/env e é servida por `GET /public/business`; zero texto de cliente específico no código.
- **Envelope de erro:** `{ error: { code: ErrorCode } }` com status HTTP adequado. Textos de erro para o usuário ficam no front, por código. Erro inesperado → log `error` + `INTERNAL`, sem stack para o cliente.
- **Segurança:** rate limit nas rotas públicas e no login, CORS restrito à origem do front, senha com argon2, cookies `httpOnly`. Nada de `any`; `unknown` + Zod nas bordas.

---

## Logs

- Pino; `logger.child({ requestId })`.
- `info` — agendamento criado/cancelado/remarcado, login, mudança de configuração.
- `warning` — ação recusada (horário ocupado, fora do funcionamento, sem permissão), rate limit, login falho.
- `error` — exceção inesperada, com `err`.
- Mensagem fixa e curta em português; variáveis no objeto de contexto.
- **Nunca logar** senha, hash, cookie de sessão, token de gerenciamento, telefone ou nome completo de cliente.

---

## Estilo de Código

- Identificadores, arquivos, rotas e chaves JSON em **inglês**. Docs, logs, textos de UI e docblocks em **português**.
- Classes com DI por construtor; sem singletons de módulo (exceto `logger`).
- **Toda função tem JSDoc em português; nenhum comentário dentro do corpo.** Precisa de comentário → renomeie ou extraia. Exceção: `// Arrange / Act / Assert` nos testes.
- Front: textos da UI centralizados (sem strings soltas nos componentes), acessível (labels, foco, contraste), mobile-first.
- **Responsividade é requisito, não acabamento:** toda tela nova entra no E2E de layout (`apps/web/e2e/layout.spec.ts`), que falha com rolagem horizontal ou violação do axe em 360, 768 e 1440 px. Antes de entregar uma tela, gerar os prints (`SCREENSHOT_DIR=<pasta> pnpm --filter @barbershop/web e2e`) e conferir: o teste não vê texto quebrado feio nem sobreposição. O E2E espera as animações de entrada terminarem antes do axe; texto em movimento acusa contraste falso.

### Glossário (PT → EN)

| Português           | Inglês        |     | Português           | Inglês              |
| ------------------- | ------------- | --- | ------------------- | ------------------- |
| Estabelecimento     | Business      |     | Profissional        | Professional        |
| Serviço             | Service       |     | Agendamento         | Booking             |
| Cliente             | Customer      |     | Horário livre       | Available slot      |
| Horário de trabalho | Working hours |     | Bloqueio / folga    | Time off            |
| Antecedência mín.   | Lead time     |     | Cancelar / remarcar | Cancel / reschedule |
| Painel              | Admin         |     | Equipe              | Staff               |

---

## Testes e TDD

**Red → Green → Refactor** em todo código novo e correção de bug. Nenhum código de produção antes de um teste vermelho pelo motivo certo. Sempre mostrar a saída real dos testes.

- **Unit** — `packages/core` e domínio com `FakeClock`; cobrir fuso, virada de dia, horário de verão (se o fuso tiver), serviço que não cabe antes do fechamento, bloqueios parciais.
- **Integração** — `buildApp` + PGlite com as migrations reais. Cenários obrigatórios sempre verdes:
  - cliente agenda horário livre → aparece no painel;
  - dois agendamentos simultâneos no mesmo horário → um sucesso, outro `SLOT_TAKEN`;
  - horário fora do funcionamento / no passado / abaixo da antecedência → recusado;
  - cancelamento pelo token libera o horário; token inválido → recusado;
  - rotas `/admin/*` sem sessão → 401; rota pública nunca devolve dados de outros clientes.
- **Concorrência em Postgres real** — `tests/integration/*.postgres.test.ts` só rodam com `TEST_DATABASE_URL` (o CI sobe um Postgres 17). O PGlite executa transações em série e não reproduz corridas; locks e deadlocks só aparecem no Postgres de verdade.
- **E2E (Playwright)** — fluxo de agendamento no celular e fluxo principal do painel.
- Proibido `it.only`/`it.skip` commitado e `setTimeout` real em teste.

### Gate antes de commit

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm --filter @barbershop/web e2e   # quando mexer no front
```

---

## Spec-Driven Development e Pair Programming

- `specs/<app>/<module>/<resource>-<action>.(yaml|md)` — endpoint, request/response, `ErrorCode`s, regras, casos de borda, logs, definition of done. Nome em inglês, conteúdo em português.
- Fases: **0 Spec** (entrevista com todas as perguntas numa mensagem, aprovação) → **1 Descoberta** → **2 Plano** (assinaturas, lista de testes, arquivos, ordem dos ciclos — aprovação) → **3 Red** → **4 Green** → **5 Refactor** (gate verde, aprovação) → **6 Documentação** (`docs/changelog.md` em "Não lançado", `docs/api.md`, bloco `delivery:` na spec — aprovação antes do commit).
- Bugs começam na Fase 1; o teste que reproduz o bug fica como regressão.
- Não ampliar escopo, não pular fase, incerteza nova → voltar à fase adequada. Regra de negócio em aberto se decide na spec, não no código.

---

## Git

- `main` como branch de trabalho; conventional commits em inglês com escopo: `feat(booking): ...`, `fix(slots): ...`, `docs(api): ...`.
- Uma mudança lógica por commit.
- **Nunca adicionar `Co-Authored-By: Claude`** nem qualquer atribuição ao Claude em commits ou PRs.
- Só commitar/abrir PR quando o usuário pedir. Nunca commitar `.env`.
