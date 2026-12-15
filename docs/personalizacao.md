# Personalização e instalação

Como preparar uma instalação para um novo estabelecimento.

## Primeiro acesso ao painel

O painel fica em `/painel`, no mesmo endereço do site. O primeiro admin é criado pelo terminal, com acesso ao banco de produção:

```bash
pnpm --filter @barbershop/api admin:create
```

O comando pede e-mail e senha (mínimo de 8 caracteres). Rodar de novo com o mesmo e-mail redefine a senha e reativa o acesso. Sem terminal interativo (ex.: shell do Render), informe pelo ambiente:

```bash
ADMIN_EMAIL=dono@barbearia.com ADMIN_PASSWORD='senha-forte' pnpm --filter @barbershop/api admin:create
```

Em desenvolvimento, `pnpm db:seed` já cria o login de teste `admin@demo.local` / `demo-admin-123`. Ele nunca é criado com `NODE_ENV=production`.

## Domínio e API

O site chama a API em `/api` no próprio domínio; a Vercel repassa para o Render. Isso mantém o cookie do painel no mesmo site (o Safari bloqueia cookie de outro domínio).

1. Em `apps/web/vercel.json`, troque `TROCAR-PELA-API.onrender.com` pelo endereço do serviço no Render.
2. No Render, `CORS_ORIGIN` deve ser o domínio do site (ex.: `https://barbearia.com.br`). Mudanças no painel só são aceitas com esse `Origin`.
3. Não defina `VITE_API_URL` na Vercel: ele faz o site chamar a API direto, e o login do painel deixa de funcionar.

## Variáveis da API

| Variável                     | Padrão                  | Para quê                                                            |
| ---------------------------- | ----------------------- | ------------------------------------------------------------------- |
| `DATABASE_URL`               | —                       | Postgres de produção (sem ela, PGlite local)                        |
| `CORS_ORIGIN`                | `http://localhost:5173` | Domínio(s) do site, separados por vírgula                           |
| `NODE_ENV`                   | `development`           | `production` liga o cookie `Secure` e tira o login de teste do seed |
| `BOOKING_RATE_LIMIT_PER_MIN` | `10`                    | Agendamentos públicos por minuto por IP                             |
| `LOGIN_RATE_LIMIT_PER_MIN`   | `5`                     | Tentativas de login por minuto por IP                               |
