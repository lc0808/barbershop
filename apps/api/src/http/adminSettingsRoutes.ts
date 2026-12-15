import {
  adminFaqBodySchema,
  adminIdParamsSchema,
  adminOrderBodySchema,
  adminSettingsBodySchema,
  AMENITIES,
  PAYMENT_METHODS,
  type AdminFaqListResponse,
  type AdminFaqResponse,
  type AdminSettingsResponse,
} from '@barbershop/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AdminSettingsService } from '../application/AdminSettingsService.js';
import type { Actor, AdminSettingsRecord } from '../application/ports.js';
import { parseInput } from './errors.js';

/** Restringe as listas do banco aos valores conhecidos do contrato. */
function settingsView(settings: AdminSettingsRecord): AdminSettingsResponse {
  return {
    ...settings,
    paymentMethods: PAYMENT_METHODS.filter((method) => settings.paymentMethods.includes(method)),
    amenities: AMENITIES.filter((amenity) => settings.amenities.includes(amenity)),
  };
}

/** Rotas de configurações e perguntas frequentes (só admin). */
export function registerAdminSettingsRoutes(
  app: FastifyInstance,
  deps: { actorOf: (request: FastifyRequest) => Promise<Actor>; settings: AdminSettingsService },
): void {
  /**
   * Identifica quem está logado e exige admin antes de ler o corpo.
   *
   * @throws DomainError com UNAUTHENTICATED ou FORBIDDEN
   */
  const adminOf = async (request: FastifyRequest): Promise<Actor> => {
    const actor = await deps.actorOf(request);
    deps.settings.assertAdmin(actor);
    return actor;
  };

  app.get('/admin/settings', async (request): Promise<AdminSettingsResponse> => {
    const actor = await adminOf(request);
    return settingsView(await deps.settings.read(actor));
  });

  app.put('/admin/settings', async (request): Promise<AdminSettingsResponse> => {
    const actor = await adminOf(request);
    const body = parseInput(adminSettingsBodySchema, request.body);
    return settingsView(await deps.settings.update(actor, body));
  });

  app.get('/admin/faq', async (request): Promise<AdminFaqListResponse> => {
    const actor = await adminOf(request);
    return { items: await deps.settings.listFaq(actor) };
  });

  app.post('/admin/faq', async (request, reply): Promise<AdminFaqResponse> => {
    const actor = await adminOf(request);
    const body = parseInput(adminFaqBodySchema, request.body);
    void reply.status(201);
    return { item: await deps.settings.createFaq(actor, body) };
  });

  app.put('/admin/faq/order', async (request, reply) => {
    const actor = await adminOf(request);
    await deps.settings.orderFaq(actor, parseInput(adminOrderBodySchema, request.body).ids);
    return reply.status(204).send();
  });

  app.put('/admin/faq/:id', async (request): Promise<AdminFaqResponse> => {
    const actor = await adminOf(request);
    const { id } = parseInput(adminIdParamsSchema, request.params);
    return { item: await deps.settings.updateFaq(actor, id, parseInput(adminFaqBodySchema, request.body)) };
  });

  app.delete('/admin/faq/:id', async (request, reply) => {
    const actor = await adminOf(request);
    const { id } = parseInput(adminIdParamsSchema, request.params);
    await deps.settings.deleteFaq(actor, id);
    return reply.status(204).send();
  });
}
