import {
  adminIdParamsSchema,
  adminStaffBodySchema,
  adminStaffUpdateBodySchema,
  type AdminPasswordResetResponse,
  type AdminStaffCreatedResponse,
  type AdminStaffListResponse,
  type AdminStaffResponse,
} from '@barbershop/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AdminStaffService } from '../application/AdminStaffService.js';
import type { Actor } from '../application/ports.js';
import { parseInput } from './errors.js';

/** Rotas de acessos da equipe (só admin). */
export function registerAdminStaffRoutes(
  app: FastifyInstance,
  deps: { actorOf: (request: FastifyRequest) => Promise<Actor>; staff: AdminStaffService },
): void {
  /**
   * Identifica quem está logado e exige admin antes de ler o corpo.
   *
   * @throws DomainError com UNAUTHENTICATED ou FORBIDDEN
   */
  const adminOf = async (request: FastifyRequest): Promise<Actor> => {
    const actor = await deps.actorOf(request);
    deps.staff.assertAdmin(actor);
    return actor;
  };

  app.get('/admin/staff', async (request): Promise<AdminStaffListResponse> => {
    const actor = await adminOf(request);
    return { staff: await deps.staff.list(actor) };
  });

  app.post('/admin/staff', async (request, reply): Promise<AdminStaffCreatedResponse> => {
    const actor = await adminOf(request);
    const body = parseInput(adminStaffBodySchema, request.body);
    void reply.status(201);
    return deps.staff.create(actor, {
      email: body.email,
      role: body.role,
      professionalId: body.professionalId ?? null,
    });
  });

  app.post('/admin/staff/:id/reset-password', async (request): Promise<AdminPasswordResetResponse> => {
    const actor = await adminOf(request);
    const { id } = parseInput(adminIdParamsSchema, request.params);
    return { temporaryPassword: await deps.staff.resetPassword(actor, id) };
  });

  app.put('/admin/staff/:id', async (request): Promise<AdminStaffResponse> => {
    const actor = await adminOf(request);
    const { id } = parseInput(adminIdParamsSchema, request.params);
    const { active } = parseInput(adminStaffUpdateBodySchema, request.body);
    return { user: await deps.staff.setActive(actor, id, active) };
  });
}
