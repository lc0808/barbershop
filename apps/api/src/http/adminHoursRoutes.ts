import {
  adminProfessionalParamsSchema,
  adminWeeklyHoursBodySchema,
  type AdminConflictsResponse,
  type AdminWeeklyHoursResponse,
  type AdminWeeklyHoursSavedResponse,
} from '@barbershop/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AdminHoursService } from '../application/AdminHoursService.js';
import type { Actor } from '../application/ports.js';
import { toBookingView } from './adminViews.js';
import { parseInput } from './errors.js';

/** Rotas do expediente semanal de cada profissional. */
export function registerAdminHoursRoutes(
  app: FastifyInstance,
  deps: { actorOf: (request: FastifyRequest) => Promise<Actor>; hours: AdminHoursService },
): void {
  /**
   * Lê o id do profissional da URL.
   *
   * @throws DomainError com VALIDATION_ERROR
   */
  const professionalId = (request: FastifyRequest): string =>
    parseInput(adminProfessionalParamsSchema, request.params).id;

  app.get('/admin/professionals/:id/hours', async (request): Promise<AdminWeeklyHoursResponse> => {
    const actor = await deps.actorOf(request);
    return deps.hours.read(actor, professionalId(request));
  });

  app.post('/admin/professionals/:id/hours/preview', async (request): Promise<AdminConflictsResponse> => {
    const actor = await deps.actorOf(request);
    const body = parseInput(adminWeeklyHoursBodySchema, request.body);
    const conflicts = await deps.hours.preview(actor, professionalId(request), body.days);
    return { conflicts: conflicts.map(toBookingView) };
  });

  app.put('/admin/professionals/:id/hours', async (request): Promise<AdminWeeklyHoursSavedResponse> => {
    const actor = await deps.actorOf(request);
    const body = parseInput(adminWeeklyHoursBodySchema, request.body);
    const saved = await deps.hours.replace(actor, professionalId(request), body.days);
    return { ...saved, conflicts: saved.conflicts.map(toBookingView) };
  });
}
