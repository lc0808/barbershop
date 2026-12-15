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

## Configurar pelo painel

Tudo fica em **Painel → Mais**, só para administradores. Numa instalação nova, nesta ordem:

1. **Configurações:** nome, WhatsApp, Instagram, endereço, referência, estacionamento, localização no mapa (copie as coordenadas do Google Maps), formas de pagamento, comodidades e nota do Google (nota, quantidade e link juntos). Embaixo ficam as regras de agendamento (grade, antecedência, janela, intervalo entre atendimentos, limite por WhatsApp, prazo para remarcar), cada uma com explicação. O fuso não muda pelo painel: trocar desloca a agenda inteira, então é feito no banco, na instalação.
2. **Serviços:** nome, categoria (agrupa no site), duração em passos de 5 minutos, preço, o que inclui, selo **Mais pedido**, combo (junta 2 ou mais serviços simples) e quem faz. Mudar preço ou duração vale só para os próximos agendamentos. Serviço não é excluído, só desativado.
3. **Profissionais:** nome, especialidade, ano em que começou, Instagram e serviços. Profissional novo só aparece para agendamento depois de ter horários (a lista avisa). Desativar mostra antes os agendamentos futuros dele, que continuam marcados para a equipe remarcar ou cancelar, e derruba o acesso dele ao painel.
4. **Acessos ao painel:** crie o login de cada profissional (vê a agenda e marca as próprias folgas) ou de outro administrador. O painel gera uma senha provisória e mostra uma única vez, para copiar e repassar. **Nova senha** gera outra e tira a pessoa do painel; **Desativar** tira na hora. O painel nunca fica sem administrador ativo, e ninguém desativa o próprio acesso.
5. **Perguntas frequentes:** as dúvidas do fim do site, na ordem que quiser.

6. **Galeria:** escreva o estilo (ex.: "Degradê") e, se quiser, o profissional; depois envie as fotos uma a uma, cada uma enquadrada em 4:5. A descrição para leitores de tela começa igual ao estilo e pode ser detalhada em **Editar**. Até 60 fotos, na ordem que quiser.

### Fotos

- **Profissional:** em **Profissionais → Editar**, depois de salvar o cadastro. Enquadramento quadrado, com opção **Preto e branco** (desligada por padrão) e **Remover foto**, que volta para as iniciais.
- **Site:** em **Configurações → Fotos do site**: topo (16:9), serviços (4:3) e espaço (4:3). Cada foto é gravada assim que enviada.
- Funciona no celular, inclusive tirando a foto na hora. Arraste para enquadrar e use o zoom (no teclado: setas e + / −). O aparelho já reduz a foto antes de enviar; a API aceita até 10 MB em JPEG, PNG, WebP ou AVIF, reduz para até 1600 px, converte para WebP e apaga a localização (GPS) e os demais dados da câmera.
- As fotos ficam no próprio Postgres, sem serviço externo. Foto trocada ou removida é apagada se não for usada em outro lugar. Use só fotos próprias ou com licença de uso.

## Horários e folgas

O seed cria a equipe de demonstração com expediente. Numa instalação nova, depois de cadastrar os profissionais:

1. Em **Painel → Horários**, escolha cada profissional e monte a semana: marque **Folga** nos dias sem atendimento, use até 3 turnos por dia (ex.: 09:00–12:00 e 13:00–19:00 para o almoço) e **Copiar para os outros dias** para repetir.
2. Em **Painel → Folgas**, cadastre feriados como **Toda a barbearia** e as folgas de cada um. Cada profissional com login também pode marcar as próprias folgas.

Mudar horário ou criar folga nunca cancela agendamentos: o painel mostra antes quem fica de fora e, depois de salvar, lista cada cliente com WhatsApp, **Remarcar** e **Cancelar**.

## Publicar (Neon, Render, Vercel)

Ordem: banco → API → site. Os três têm plano gratuito.

1. **Neon:** crie o projeto (região `AWS US East (N. Virginia)`, a mesma do Render) e copie a connection string **sem** `-pooler` no host, com `?sslmode=require`. A conexão com pooler não aceita os comandos preparados que a API usa.
2. **Banco:** no seu computador, aplique as migrations e crie a barbearia e o primeiro admin direto no Neon:
   ```bash
   cd apps/api
   DATABASE_URL="postgresql://..." NODE_ENV=production pnpm db:seed
   DATABASE_URL="postgresql://..." pnpm admin:create
   ```
   Com `NODE_ENV=production`, o seed não cria o login de teste.
3. **Render:** **New → Blueprint**, escolha o repositório; o `render.yaml` da raiz cria o serviço `barbershop-api`. Preencha `DATABASE_URL` (a do Neon) e, por enquanto, `CORS_ORIGIN` com `https://exemplo.vercel.app`. Confira `https://<servico>.onrender.com/health`. No plano gratuito o serviço dorme após 15 minutos sem uso e leva uns 50 s para acordar.
4. **Vercel:** ponha o endereço do Render no destino de `/api` em `apps/web/vercel.json` e faça o push. Depois **Add New → Project**, importe o repositório com **Root Directory** `apps/web` (as demais opções vêm do `vercel.json`).
5. Volte ao Render e troque `CORS_ORIGIN` pelo domínio final da Vercel (ex.: `https://barbershop.vercel.app`; com domínio próprio, os dois separados por vírgula).

## Domínio e API

O site chama a API em `/api` no próprio domínio; a Vercel repassa para o Render. Isso mantém o cookie do painel no mesmo site (o Safari bloqueia cookie de outro domínio).

1. Em `apps/web/vercel.json`, o destino de `/api` é o endereço do serviço no Render (nesta instalação, `barbershop-api-ory9.onrender.com`).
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
| `TRUST_PROXY`                | `false`                 | `true` atrás de proxy (Render): limites usam o IP do visitante      |
