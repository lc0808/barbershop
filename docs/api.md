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
| `RATE_LIMITED`           | 429  | Muitas requisições do mesmo IP                                               |
| `INTERNAL`               | 500  | Erro inesperado (detalhes só no log do servidor)                             |

Os textos exibidos ao usuário ficam no front, por código.

## Rotas públicas

### `GET /health`

`200 { "status": "ok" }`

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
