import {
  adminIdParamsSchema,
  adminOrderBodySchema,
  adminProfessionalBodySchema,
  adminProfessionalUpdateBodySchema,
  type AdminConflictsResponse,
  type AdminProfessionalBody,
  type AdminProfessionalResponse,
  type AdminProfessionalSavedResponse,
  type AdminProfessionalsResponse,
  adminServiceBodySchema,
  adminServiceUpdateBodySchema,
  type AdminServiceResponse,
  type AdminServicesResponse,
  type AdminServiceUpdateBody,
} from '@barbershop/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AdminCatalogService } from '../application/AdminCatalogService.js';
import type { Actor, ProfessionalInput, ServiceInput } from '../application/ports.js';
import { toBookingView } from './adminViews.js';
import { parseInput } from './errors.js';

/** Converte o corpo do contrato (campos opcionais) no formato do caso de uso (nulos explícitos). */
function serviceFields(body: Omit<AdminServiceUpdateBody, 'active'>): Omit<ServiceInput, 'active'> {
  return { ...body, description: body.description || null, category: body.category || null };
}

/** Converte o corpo do profissional (campos opcionais) em nulos explícitos. */
function professionalFields(body: AdminProfessionalBody): Omit<ProfessionalInput, 'active'> {
  return {
    name: body.name,
    specialty: body.specialty || null,
    careerStartYear: body.careerStartYear ?? null,
    instagram: body.instagram || null,
    serviceIds: body.serviceIds,
  };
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

  app.get('/admin/professionals', async (request): Promise<AdminProfessionalsResponse> => {
    const actor = await adminOf(request);
    return { professionals: await deps.catalog.listProfessionals(actor) };
  });

  app.post('/admin/professionals', async (request, reply): Promise<AdminProfessionalResponse> => {
    const actor = await adminOf(request);
    const body = parseInput(adminProfessionalBodySchema, request.body);
    void reply.status(201);
    return { professional: await deps.catalog.createProfessional(actor, professionalFields(body)) };
  });

  app.put('/admin/professionals/order', async (request, reply) => {
    const actor = await adminOf(request);
    await deps.catalog.orderProfessionals(actor, parseInput(adminOrderBodySchema, request.body).ids);
    return reply.status(204).send();
  });

  app.post(
    '/admin/professionals/:id/deactivate/preview',
    async (request): Promise<AdminConflictsResponse> => {
      const actor = await adminOf(request);
      const { id } = parseInput(adminIdParamsSchema, request.params);
      return { conflicts: (await deps.catalog.deactivationPreview(actor, id)).map(toBookingView) };
    },
  );

  app.put('/admin/professionals/:id', async (request): Promise<AdminProfessionalSavedResponse> => {
    const actor = await adminOf(request);
    const { id } = parseInput(adminIdParamsSchema, request.params);
    const { active, ...body } = parseInput(adminProfessionalUpdateBodySchema, request.body);
    const saved = await deps.catalog.updateProfessional(actor, id, { ...professionalFields(body), active });
    return { professional: saved.professional, conflicts: saved.conflicts.map(toBookingView) };
  });
}
