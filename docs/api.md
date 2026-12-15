# API

Base: `apps/api`. JSON em UTF-8; instantes sempre em ISO 8601 UTC (`2026-12-15T12:00:00.000Z`). Contratos (schemas Zod e tipos) em `packages/contracts`.

## Erros

Todo erro segue o envelope:

```json
{ "error": { "code": "SLOT_TAKEN" } }
```

| Código                   | HTTP | Quando                                                                       |
| ------------------------ | ---- | ---------------------------------------------------------------------------- |
| `VALIDATION_ERROR`       | 400  | Query/corpo fora do schema ou JSON malformado                                |
| `INVALID_PHONE`          | 400  | Telefone não é celular brasileiro válido                                     |
| `NOT_FOUND`              | 404  | Rota inexistente ou token de gerenciamento inválido                          |
| `SERVICE_NOT_FOUND`      | 404  | Serviço inexistente ou inativo                                               |
| `PROFESSIONAL_NOT_FOUND` | 404  | Profissional inexistente ou inativo                                          |
| `SERVICE_NOT_OFFERED`    | 422  | O profissional não faz algum dos serviços                                    |
| `SLOT_UNAVAILABLE`       | 409  | Horário fora da lista de livres (passado, fora do expediente, grade, janela) |
| `SLOT_TAKEN`             | 409  | Outro agendamento ocupou o horário no instante da gravação                   |
| `BOOKING_LIMIT_REACHED`  | 409  | Telefone já tem o máximo de agendamentos futuros                             |
| `BOOKING_NOT_ACTIVE`     | 409  | Agendamento já cancelado, concluído ou com falta registrada                  |
| `CHANGE_WINDOW_CLOSED`   | 409  | Cliente tentou mudar depois do prazo (2 h antes, pelo link)                  |
| `NOT_STARTED`            | 409  | Equipe tentou marcar concluído ou falta antes do horário de início           |
| `UNAUTHENTICATED`        | 401  | Rota do painel sem sessão válida                                             |
| `INVALID_CREDENTIALS`    | 401  | E-mail ou senha incorretos (mesma resposta para e-mail inexistente)          |
| `FORBIDDEN`              | 403  | Sem permissão (agenda de outro profissional) ou mudança vinda de outro site  |
| `RATE_LIMITED`           | 429  | Muitas requisições do mesmo IP                                               |
| `FILE_TOO_LARGE`         | 413  | Foto acima de 10 MB                                                          |
| `UNSUPPORTED_IMAGE`      | 415  | Arquivo que não é JPEG, PNG, WebP ou AVIF (ou está corrompido)               |
| `IMAGE_NOT_FOUND`        | 404  | Imagem informada não foi enviada ou já foi apagada                           |
| `GALLERY_FULL`           | 409  | A galeria já tem 60 fotos                                                    |
| `INTERNAL`               | 500  | Erro inesperado (detalhes só no log do servidor)                             |

Os textos exibidos ao usuário ficam no front, por código.

## Rotas públicas

### `GET /health`

`200 { "status": "ok" }`

### `GET /public/business`

Dados do estabelecimento (cache 60 s). `openingHours` resume os expedientes da equipe ativa: menor início e maior fim de cada dia da semana (0 = domingo).

```json
{
  "name": "Barbearia Demo",
  "timeZone": "America/Sao_Paulo",
  "address": { "line": "Rua A, 10", "city": "São Paulo" },
  "contacts": { "whatsapp": "+5511987654321", "instagram": "barbearia" },
  "images": { "hero": "/demo/hero.jpg", "services": "/demo/tools.jpg", "place": "/demo/place.jpg" },
  "location": {
    "reference": "Ao lado da padaria",
    "parking": "Vagas na rua",
    "latitude": -23.5505,
    "longitude": -46.6333
  },
  "paymentMethods": ["pix", "credit", "debit", "cash"],
  "amenities": ["wifi", "coffee", "ac", "accessible"],
  "reviews": { "rating": null, "count": null, "url": null },
  "openingHours": [{ "weekday": 2, "open": "09:00", "close": "19:00" }],
  "booking": {
    "slotStepMin": 15,
    "leadTimeMin": 60,
    "horizonDays": 30,
    "changeCutoffMin": 120,
    "lateToleranceMin": 10
  }
}
```

`paymentMethods` aceita `pix`, `credit`, `debit` e `cash`; `amenities` aceita `wifi`, `coffee`, `beer`, `ac`, `accessible`, `kids`, `tv` e `games` (valores desconhecidos no banco são ignorados, na ordem dessas listas). `latitude` e `longitude` vêm juntas ou as duas `null`. `lateToleranceMin` é a tolerância de atraso em minutos, ou `null`. `reviews` traz a nota do Google (`rating`), a quantidade de avaliações (`count`) e o link para elas (`url`); nota e quantidade vêm juntas ou as duas `null`.

Campos de endereço e contato podem ser `null`.

### `GET /public/services`

Serviços ativos em ordem (cache 60 s): `{ "services": [{ "id", "name", "description", "durationMin", "priceCents", "category", "includes": [], "popular", "comboOf": [], "professionalIds": [] }] }`. `category` é o grupo (texto livre ou `null`), `includes` o que vem no serviço, `popular` o selo "Mais pedido" e `comboOf` os serviços que o combo reúne (vazio se não for combo ou se alguma parte estiver inativa).

### `GET /public/professionals`

Profissionais ativos em ordem (cache 60 s): `{ "professionals": [{ "id", "name", "photoUrl", "specialty", "careerStartYear", "instagram", "serviceIds": [] }] }`. `photoUrl` é a foto do profissional, `specialty` a especialidade em uma frase, `careerStartYear` o ano em que começou na profissão e `instagram` o usuário sem `@`; todos podem ser `null`.

### `GET /public/faq`

Perguntas frequentes em ordem (cache 60 s): `{ "items": [{ "id", "question", "answer" }] }`.

### `GET /public/gallery`

Fotos da galeria de trabalhos em ordem (cache 60 s): `{ "photos": [{ "id", "imageUrl", "alt", "style", "professionalId" }] }`. `style` é o rótulo do filtro (ex.: "Degradê"); `professionalId` é `null` quando a foto não é de ninguém da equipe ativa.

### `GET /public/slots`

Horários livres de um dia para um conjunto de serviços.

| Query            | Formato                                           |
| ---------------- | ------------------------------------------------- |
| `date`           | `YYYY-MM-DD` (dia local do estabelecimento)       |
| `serviceIds`     | uuids separados por vírgula, 1 a 5, sem repetição |
| `professionalId` | uuid ou `any`                                     |

```json
{ "slots": [{ "startsAt": "2026-12-15T12:00:00.000Z", "professionalIds": ["<uuid>", "<uuid>"] }] }
```

Erros: `VALIDATION_ERROR`, `SERVICE_NOT_FOUND`, `PROFESSIONAL_NOT_FOUND`, `SERVICE_NOT_OFFERED`.

### `POST /public/bookings`

Confirma um agendamento. Rate limit por IP (`BOOKING_RATE_LIMIT_PER_MIN`, padrão 10).

```json
{
  "serviceIds": ["<uuid>"],
  "professionalId": "<uuid> | any",
  "startsAt": "2026-12-15T12:00:00.000Z",
  "customer": { "name": "Carlos Lima", "phone": "(11) 98765-4321", "notes": "opcional" }
}
```

`201`:

```json
{
  "booking": {
    "id": "<uuid>",
    "startsAt": "2026-12-15T12:00:00.000Z",
    "endsAt": "2026-12-15T12:45:00.000Z",
    "professional": { "id": "<uuid>", "name": "Ana" },
    "services": [{ "id": "<uuid>", "name": "Corte", "durationMin": 30, "priceCents": 4000 }],
    "totalPriceCents": 4000
  },
  "manageToken": "<43 caracteres base64url>",
  "icsUrl": "/public/bookings/<token>/ics"
}
```

- O `manageToken` só aparece nesta resposta; o banco guarda apenas o SHA-256.
- Com `any`, o sistema escolhe o profissional livre com menos agendamentos no dia (empate: ordem de cadastro).

Erros: todos os da tabela, exceto `NOT_FOUND`.

### `GET /public/bookings/:token/ics`

Arquivo `text/calendar` com o agendamento (horários em UTC). Token inválido → `404 NOT_FOUND`.

## Gerenciamento pelo link

O cliente acessa com o `manageToken` recebido ao agendar. As três rotas têm rate limit por IP e os logs registram só o padrão da rota.

### `GET /public/bookings/:token`

```json
{
  "booking": {
    "id": "<uuid>",
    "status": "confirmed",
    "startsAt": "2026-12-15T12:00:00.000Z",
    "endsAt": "2026-12-15T12:30:00.000Z",
    "professional": { "id": "<uuid>", "name": "Ana" },
    "services": [{ "id": "<uuid>", "name": "Corte", "durationMin": 30, "priceCents": 4000 }],
    "totalPriceCents": 4000,
    "customer": { "name": "Carlos Lima", "phoneMasked": "(11) 9****-4321" },
    "notes": null
  },
  "canChange": true,
  "changeDeadline": "2026-12-15T10:00:00.000Z",
  "business": { "name": "Barbearia Demo", "timeZone": "America/Sao_Paulo" }
}
```

`canChange` é `true` só com status `confirmed` e antes de `changeDeadline` (início − prazo). Erros: `NOT_FOUND`.

### `POST /public/bookings/:token/cancel`

Sem corpo. Responde a mesma view, já com `status: "cancelled"`; o horário é liberado na hora.

Erros: `NOT_FOUND`, `BOOKING_NOT_ACTIVE`, `CHANGE_WINDOW_CLOSED`.

### `POST /public/bookings/:token/reschedule`

```json
{
  "startsAt": "2026-12-15T12:30:00.000Z",
  "professionalId": "<uuid> | any (opcional; ausente = mesmo profissional)"
}
```

Responde a mesma view com o novo horário. Mantém serviços (preço e duração copiados no agendamento), cliente e token. A troca é atômica: o horário antigo só é liberado junto com a gravação do novo. Para listar horários, o front usa `GET /public/slots` com os mesmos serviços.

Erros: `NOT_FOUND`, `VALIDATION_ERROR`, `BOOKING_NOT_ACTIVE`, `CHANGE_WINDOW_CLOSED`, `PROFESSIONAL_NOT_FOUND`, `SERVICE_NOT_OFFERED`, `SLOT_UNAVAILABLE`, `SLOT_TAKEN`.

## Painel da equipe

Todas as rotas `/admin/*`, menos o login, exigem a sessão (`UNAUTHENTICATED` sem ela). Em produção o site chama a API por `/api` no próprio domínio (rewrite da Vercel), para o cookie ser do mesmo site.

- **Sessão:** cookie `sid` `httpOnly`, `SameSite=Lax`, `Secure` em produção, válido por 14 dias desde o último uso; no banco fica só o SHA-256 do token.
- **CSRF:** `POST` em `/admin/*` só com o header `Origin` igual a um dos `CORS_ORIGIN` (`FORBIDDEN` caso contrário).
- **Papéis:** `admin` vê e altera tudo; `professional` só a própria agenda (`FORBIDDEN` nas outras).
- **Telefone:** o painel recebe o WhatsApp completo do cliente (E.164); as rotas públicas nunca.

### `POST /admin/auth/login`

```json
{ "email": "dono@barbearia.com", "password": "..." }
```

Responde `{ "user": { "id", "email", "role": "admin|professional", "professionalId": "<uuid>|null", "name" } }` e grava o cookie. Limite de `LOGIN_RATE_LIMIT_PER_MIN` tentativas por minuto por IP (padrão 5).

Erros: `VALIDATION_ERROR`, `INVALID_CREDENTIALS`, `RATE_LIMITED`, `FORBIDDEN` (Origin).

### `POST /admin/auth/logout`

`?all=1` encerra as sessões de todos os aparelhos do usuário. Responde `204` e apaga o cookie.

### `GET /admin/auth/me`

Responde `{ "user": ... }` como o login.

### `GET /admin/agenda?date=2026-12-15`

Dia local no fuso do estabelecimento. `professionalId` opcional (admin).

```json
{
  "date": "2026-12-15",
  "timeZone": "America/Sao_Paulo",
  "professionals": [
    {
      "id": "<uuid>",
      "name": "Rafael",
      "photoUrl": "/demo/team/rafael.jpg",
      "shifts": [{ "start": "09:00", "end": "12:00" }],
      "timeOff": [
        {
          "id": "<uuid>",
          "professionalId": "<uuid> | null",
          "startsAt": "...",
          "endsAt": "...",
          "reason": "Médico"
        }
      ]
    }
  ],
  "bookings": [
    {
      "id": "<uuid>",
      "professionalId": "<uuid>",
      "startsAt": "...",
      "endsAt": "...",
      "status": "confirmed",
      "source": "public",
      "services": [{ "id": "<uuid>", "name": "Corte" }],
      "priceCents": 4500,
      "customer": { "name": "Carlos Lima", "phone": "+5511987654321" },
      "notes": null,
      "cancelledBy": null
    }
  ]
}
```

Bloqueios gerais do estabelecimento aparecem em todas as colunas. Cancelados vêm no fim.

Erros: `VALIDATION_ERROR`, `FORBIDDEN`.

### `GET /admin/slots`

Mesma query de `GET /public/slots` (com `professionalId` obrigatório e definido) e `excludeBookingId` opcional. Sem antecedência mínima, para encaixar quem chegou agora; com `excludeBookingId`, o agendamento remarcado não conta como ocupado.

### `POST /admin/bookings`

```json
{
  "serviceIds": ["<uuid>"],
  "professionalId": "<uuid>",
  "startsAt": "2026-12-15T12:00:00.000Z",
  "customer": { "name": "Ana Souza", "phone": "(11) 98765-4321" },
  "notes": "opcional"
}
```

`201` com `{ "booking": <item da agenda> }`. Ignora antecedência mínima e o limite por telefone; `source: "staff"`.

Erros: `VALIDATION_ERROR`, `INVALID_PHONE`, `FORBIDDEN`, `SERVICE_NOT_FOUND`, `PROFESSIONAL_NOT_FOUND`, `SERVICE_NOT_OFFERED`, `SLOT_UNAVAILABLE`, `SLOT_TAKEN`.

### `POST /admin/bookings/:id/cancel`

Sem corpo. Registra `cancelledBy: "staff"` e libera o horário. Erros: `NOT_FOUND`, `FORBIDDEN`, `BOOKING_NOT_ACTIVE`.

### `POST /admin/bookings/:id/reschedule`

`{ "startsAt": "...", "professionalId": "<uuid> (opcional)" }`. Mesmas regras de criar; troca atômica. Erros: os de criar mais `NOT_FOUND` e `BOOKING_NOT_ACTIVE`.

### `POST /admin/bookings/:id/status`

`{ "status": "completed" | "no_show" }`. Só em agendamento confirmado e depois do início. Erros: `NOT_FOUND`, `FORBIDDEN`, `BOOKING_NOT_ACTIVE`, `NOT_STARTED`.

### `GET /admin/customers/lookup?phone=(11) 98765-4321`

Telefone em qualquer formato. Responde `{ "customer": { "name": "Carlos Lima" } }` ou `{ "customer": null }` (nunca o telefone nem outros dados). O painel usa para avisar que agendar com outro nome troca o nome do cliente.

Erros: `VALIDATION_ERROR`, `INVALID_PHONE`.

## Folgas e bloqueios

Bloqueio com `professionalId: null` vale para a barbearia inteira. Nenhuma rota cancela agendamento: os que ficam dentro do bloqueio voltam em `conflicts` (itens no formato da agenda) para a equipe remarcar ou cancelar.

- **Permissões:** admin mexe em todos; profissional cria e exclui só os próprios e vê também os da barbearia (`FORBIDDEN` no resto).

### `GET /admin/time-off`

Bloqueios que ainda não terminaram, por início. `professionalId` opcional (admin) traz os dele e os da barbearia.

```json
{
  "timeOff": [
    {
      "id": "<uuid>",
      "professionalId": "<uuid> | null",
      "startsAt": "...",
      "endsAt": "...",
      "reason": "Médico"
    }
  ]
}
```

### `POST /admin/time-off`

```json
{
  "professionalId": "<uuid> | null",
  "period": { "kind": "days", "from": "2026-12-24", "to": "2026-12-25" },
  "reason": "Natal (opcional, até 120)"
}
```

Ou `"period": { "kind": "hours", "date": "2026-12-16", "start": "14:00", "end": "16:00" }`. Dias inteiros vão da meia-noite local do primeiro dia à meia-noite seguinte ao último, no fuso da barbearia (no máximo 366 dias). Não pode terminar no passado.

`201` com `{ "timeOff": <item>, "conflicts": [<item da agenda>] }`.

Erros: `VALIDATION_ERROR`, `FORBIDDEN`, `PROFESSIONAL_NOT_FOUND`.

### `POST /admin/time-off/preview`

Mesmo corpo; não grava. Responde `{ "startsAt", "endsAt", "conflicts" }`.

### `DELETE /admin/time-off/:id`

`204`; o horário volta a ficar livre na hora. Erros: `NOT_FOUND`, `FORBIDDEN`.

## Expediente semanal

### `GET /admin/professionals/:id/hours`

Sempre os 7 dias (`weekday` 0 = domingo); folga = `shifts` vazio. Profissional só lê o próprio.

```json
{
  "professionalId": "<uuid>",
  "days": [
    {
      "weekday": 2,
      "shifts": [
        { "start": "09:00", "end": "12:00" },
        { "start": "13:00", "end": "19:00" }
      ]
    }
  ]
}
```

Erros: `NOT_FOUND`, `FORBIDDEN`.

### `PUT /admin/professionals/:id/hours`

Só admin. Corpo `{ "days": [...] }` com os 7 dias, até 3 turnos por dia, `HH:mm` de 5 em 5 minutos (fim pode ser `24:00`), sem sobreposição. Troca a semana inteira numa transação e responde a semana salva com `conflicts`: agendamentos confirmados futuros, dentro da janela de agendamento, que ficaram fora do horário.

Erros: `VALIDATION_ERROR`, `NOT_FOUND`, `FORBIDDEN`.

### `POST /admin/professionals/:id/hours/preview`

Mesmo corpo; não grava. Responde `{ "conflicts": [...] }`.

## Catálogo, acessos e configurações

Todas as rotas abaixo são só de admin: profissional recebe `FORBIDDEN` (403), antes de qualquer validação do corpo; sem sessão, `UNAUTHENTICATED` (401). Rotas de ordem recebem `{ "ids": [...] }` com **todos** os itens existentes, sem repetir (senão `VALIDATION_ERROR`), e respondem `204`.

### Serviços

- `GET /admin/services` → `{ "services": [{ "id", "name", "description", "durationMin", "priceCents", "active", "sortOrder", "category", "includes", "popular", "comboOf", "professionalIds" }] }`, ativos e inativos, na ordem do site.
- `POST /admin/services` → `201 { "service" }`. Corpo:

```json
{
  "name": "Pigmentação (2–60)",
  "description": "opcional, até 300",
  "durationMin": 25,
  "priceCents": 3000,
  "category": "Barba (opcional, até 40)",
  "includes": ["até 8 itens de até 60"],
  "popular": false,
  "comboOf": [],
  "professionalIds": ["<uuid>"]
}
```

Duração de 5 a 480 em passos de 5; preço de 0 a 1.000.000 centavos. Entra no fim da ordem.

- `PUT /admin/services/:id` → `{ "service" }`. Mesmo corpo + `"active"`. Desativar tira do site; agendamentos já feitos guardam preço e duração.
- `PUT /admin/services/order`.

Erros: `VALIDATION_ERROR`, `NOT_FOUND`, `PROFESSIONAL_NOT_FOUND`, `INVALID_COMBO` (422): combo com menos de 2 partes, parte repetida, inativa, inexistente, que é combo ou o próprio serviço; ou desativar serviço que é parte de combo ativo.

### Profissionais

- `GET /admin/professionals` → `{ "professionals": [{ "id", "name", "photoUrl", "specialty", "careerStartYear", "instagram", "active", "sortOrder", "serviceIds", "hasHours", "access": { "userId", "email", "active" } | null }] }`.
- `POST /admin/professionals` → `201 { "professional" }`. Corpo `{ "name" (2–40), "specialty"? (até 60), "careerStartYear"? (1950 até o ano atual), "instagram"? (usuário sem @), "serviceIds" }`. Começa sem horários (`hasHours: false`) e só aparece para agendamento depois do expediente.
- `PUT /admin/professionals/:id` → `{ "professional", "conflicts" }`. Mesmo corpo + `"active"`. Ao desativar, `conflicts` traz os agendamentos confirmados futuros dele (nenhum é cancelado), e o acesso dele ao painel é desativado com as sessões. Reativar não reativa o acesso.
- `POST /admin/professionals/:id/deactivate/preview` → `{ "conflicts" }`, sem gravar.
- `PUT /admin/professionals/order`.

Erros: `VALIDATION_ERROR`, `NOT_FOUND`, `SERVICE_NOT_FOUND`.

### Acessos da equipe

- `GET /admin/staff` → `{ "staff": [{ "id", "email", "role", "professionalId", "name", "active" }] }` (nunca o hash).
- `POST /admin/staff` → `201 { "user", "temporaryPassword" }`. Corpo `{ "email", "role": "admin" | "professional", "professionalId" }` (`professionalId` obrigatório para profissional e proibido para admin). A senha provisória tem 16 caracteres sem ambíguos, vem só nesta resposta e nunca vai para o log.
- `POST /admin/staff/:id/reset-password` → `{ "temporaryPassword" }`; a senha antiga para de funcionar e as sessões do usuário são encerradas.
- `PUT /admin/staff/:id` com `{ "active" }` → `{ "user" }`; desativar encerra as sessões.

Erros: `VALIDATION_ERROR`, `NOT_FOUND`, `EMAIL_TAKEN` (409, sem diferenciar maiúsculas), `ACCESS_EXISTS` (409, profissional já tem login), `PROFESSIONAL_NOT_FOUND` (inexistente ou inativo, ao criar ou reativar), `LAST_ADMIN` (409, desativar a si mesmo ou o último admin ativo).

### Configurações

- `GET /admin/settings` → `{ "name", "timeZone", "whatsapp", "instagram", "addressLine", "city", "addressReference", "parking", "latitude", "longitude", "paymentMethods", "amenities", "lateToleranceMin", "googleRating", "googleReviewCount", "googleReviewsUrl", "slotStepMin", "leadTimeMin", "horizonDays", "bufferMin", "maxActiveBookingsPerPhone", "changeCutoffMin" }`.
- `PUT /admin/settings` com os mesmos campos, menos `timeZone` (campo a mais é recusado). Opcionais vão como `null`. Regras: `slotStepMin` em 5, 10, 15, 20, 30 ou 60; `leadTimeMin` 0–1440; `horizonDays` 1–180; `bufferMin` 0–60; `maxActiveBookingsPerPhone` 1–10; `changeCutoffMin` 0–2880; `lateToleranceMin` 0–60; latitude e longitude juntas; nota (1–5), quantidade e link `https` juntos; pagamento e comodidades só dos valores conhecidos. O WhatsApp é gravado como `+55…`. Vale na hora para `/public/business` e para os horários livres.

Erros: `VALIDATION_ERROR`, `INVALID_PHONE`.

### Perguntas frequentes

- `GET /admin/faq` → `{ "items": [{ "id", "question", "answer" }] }`.
- `POST /admin/faq` → `201 { "item" }`; corpo `{ "question" (5–160), "answer" (5–800) }`.
- `PUT /admin/faq/:id` → `{ "item" }`; `DELETE /admin/faq/:id` → `204`; `PUT /admin/faq/order`.

Erros: `VALIDATION_ERROR`, `NOT_FOUND`.

## Fotos

Só admin; profissional recebe `403` e sem sessão `401`, antes de validar o corpo.

### Envio e entrega

- `POST /admin/images` (`multipart/form-data`, campo `file`, até 10 MB, 30 envios por minuto por sessão) → `201 { "image": { "id", "url", "width", "height", "sizeBytes" } }`. A API aceita JPEG, PNG, WebP e AVIF (HEIC não: o iPhone converte para JPEG ao enviar pelo navegador), gira conforme a câmera, reduz o lado maior para até 1600 px, recodifica em WebP e remove EXIF/GPS. O `id` é o SHA-256 do WebP final, então a mesma foto enviada duas vezes vira uma só. Lado menor que 200 px → `VALIDATION_ERROR`.
- `GET /public/images/<id>.webp` → bytes com `content-type: image/webp` e `cache-control: public, max-age=31536000, immutable`; id desconhecido → `NOT_FOUND`.
- Imagens enviadas e não usadas em lugar nenhum são apagadas depois de 24 h (a limpeza roda a cada envio). Trocar ou remover uma foto apaga a anterior na mesma transação, se ela não for usada em outro lugar.

Erros: `FILE_TOO_LARGE`, `UNSUPPORTED_IMAGE`, `VALIDATION_ERROR`, `RATE_LIMITED`.

### Uso

- `PUT /admin/professionals/:id/photo` com `{ "imageId": "<id>" | null }` → `{ "professional" }`. `null` volta para as iniciais.
- `PUT /admin/settings/images` com `{ "hero", "services", "place" }` (cada um id ou `null` para manter a atual) → `{ "images": { "hero", "services", "place" } }` com as URLs; vale na hora para `/public/business`.
- `GET /admin/gallery` → `{ "photos": [{ "id", "imageUrl", "alt", "style", "professionalId" }] }`.
- `POST /admin/gallery` → `201 { "photo" }`; corpo `{ "imageId", "alt" (3–120), "style" (2–40), "professionalId"? }`. Até 60 fotos.
- `PUT /admin/gallery/:id` com `{ "alt", "style", "professionalId"? }` → `{ "photo" }`; sem `professionalId` tira o vínculo.
- `DELETE /admin/gallery/:id` → `204`; `PUT /admin/gallery/order` com `{ "ids" }` (todas as fotos, sem repetir) → `204`.

Erros: `VALIDATION_ERROR`, `NOT_FOUND`, `IMAGE_NOT_FOUND`, `PROFESSIONAL_NOT_FOUND`, `GALLERY_FULL`.
