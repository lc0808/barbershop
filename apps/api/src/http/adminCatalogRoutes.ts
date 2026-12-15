import {
  adminIdParamsSchema,
  adminOrderBodySchema,
  adminServiceBodySchema,
  adminServiceUpdateBodySchema,
  type AdminServiceResponse,
  type AdminServicesResponse,
  type AdminServiceUpdateBody,
} from '@barbershop/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AdminCatalogService } from '../application/AdminCatalogService.js';
import type { Actor, ServiceInput } from '../application/ports.js';
import { parseInput } from './errors.js';

/** Converte o corpo do contrato (campos opcionais) no formato do caso de uso (nulos explícitos). */
function serviceFields(body: Omit<AdminServiceUpdateBody, 'active'>): Omit<ServiceInput, 'active'> {
  return { ...body, description: body.description || null, category: body.category || null };
}

/** Rotas do catálogo do painel (só admin). */
export function registerAdminCatalogRoutes(
  app: FastifyInstance,
  deps: { actorOf: (request: FastifyRequest) => Promise<Actor>; catalog: AdminCatalogService },
): void {
  /**
   * Identifica quem está logado e exige admin antes de ler o corpo.
   *
   * @throws DomainError com UNAUTHENTICATED ou FORBIDDEN
   */
  const adminOf = async (request: FastifyRequest): Promise<Actor> => {
    const actor = await deps.actorOf(request);
    deps.catalog.assertAdmin(actor);
    return actor;
  };

  app.get('/admin/services', async (request): Promise<AdminServicesResponse> => {
    const actor = await adminOf(request);
    return { services: await deps.catalog.listServices(actor) };
  });

  app.post('/admin/services', async (request, reply): Promise<AdminServiceResponse> => {
    const actor = await adminOf(request);
    const body = parseInput(adminServiceBodySchema, request.body);
    void reply.status(201);
    return { service: await deps.catalog.createService(actor, serviceFields(body)) };
  });

  app.put('/admin/services/order', async (request, reply) => {
    const actor = await adminOf(request);
    await deps.catalog.orderServices(actor, parseInput(adminOrderBodySchema, request.body).ids);
    return reply.status(204).send();
  });

  app.put('/admin/services/:id', async (request): Promise<AdminServiceResponse> => {
    const actor = await adminOf(request);
    const { id } = parseInput(adminIdParamsSchema, request.params);
    const { active, ...body } = parseInput(adminServiceUpdateBodySchema, request.body);
    return { service: await deps.catalog.updateService(actor, id, { ...serviceFields(body), active }) };
  });
}
