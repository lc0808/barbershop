import {
  adminTimeOffBodySchema,
  adminTimeOffParamsSchema,
  adminTimeOffQuerySchema,
  type AdminTimeOffCreatedResponse,
  type AdminTimeOffItem,
  type AdminTimeOffListResponse,
  type AdminTimeOffPreviewResponse,
} from '@barbershop/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AdminTimeOffService, TimeOffInput } from '../application/AdminTimeOffService.js';
import type { Actor, TimeOffRecord } from '../application/ports.js';
import { parseInput } from './errors.js';
import { iso, toBookingView } from './adminViews.js';

/** Formato do contrato para um bloqueio. */
function toTimeOffItem(record: TimeOffRecord): AdminTimeOffItem {
  return { ...record, startsAt: iso(record.startsAt), endsAt: iso(record.endsAt) };
}

/**
 * Lê e valida o corpo de um bloqueio.
 *
 * @throws DomainError com VALIDATION_ERROR
 */
function timeOffInput(request: FastifyRequest): TimeOffInput {
  const body = parseInput(adminTimeOffBodySchema, request.body);
  return { professionalId: body.professionalId, period: body.period, reason: body.reason };
}

/** Rotas de bloqueios do painel (folgas, feriados, compromissos). */
export function registerAdminTimeOffRoutes(
  app: FastifyInstance,
  deps: { actorOf: (request: FastifyRequest) => Promise<Actor>; timeOff: AdminTimeOffService },
): void {
  app.get('/admin/time-off', async (request): Promise<AdminTimeOffListResponse> => {
    const actor = await deps.actorOf(request);
    const query = parseInput(adminTimeOffQuerySchema, request.query);
    return { timeOff: (await deps.timeOff.list(actor, query.professionalId)).map(toTimeOffItem) };
  });

  app.post('/admin/time-off/preview', async (request): Promise<AdminTimeOffPreviewResponse> => {
    const actor = await deps.actorOf(request);
    const preview = await deps.timeOff.preview(actor, timeOffInput(request));
    return {
      startsAt: iso(preview.startsAt),
      endsAt: iso(preview.endsAt),
      conflicts: preview.conflicts.map(toBookingView),
    };
  });

  app.post('/admin/time-off', async (request, reply): Promise<AdminTimeOffCreatedResponse> => {
    const actor = await deps.actorOf(request);
    const created = await deps.timeOff.create(actor, timeOffInput(request));
    void reply.status(201);
    return { timeOff: toTimeOffItem(created.timeOff), conflicts: created.conflicts.map(toBookingView) };
  });

  app.delete('/admin/time-off/:id', async (request, reply) => {
    const actor = await deps.actorOf(request);
    await deps.timeOff.remove(actor, parseInput(adminTimeOffParamsSchema, request.params).id);
    return reply.status(204).send();
  });
}
