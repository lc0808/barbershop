import {
  adminGalleryBodySchema,
  adminGalleryUpdateBodySchema,
  adminIdParamsSchema,
  adminOrderBodySchema,
  adminProfessionalPhotoBodySchema,
  adminSiteImagesBodySchema,
  type AdminGalleryListResponse,
  type AdminGalleryPhotoResponse,
  type AdminSiteImagesResponse,
} from '@barbershop/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AdminCatalogService } from '../application/AdminCatalogService.js';
import type { AdminPhotoService } from '../application/AdminPhotoService.js';
import type { Actor } from '../application/ports.js';
import { parseInput } from './errors.js';

/** Rotas de uso das fotos: profissional, fotos do site e galeria (só admin). */
export function registerAdminPhotoRoutes(
  app: FastifyInstance,
  deps: {
    actorOf: (request: FastifyRequest) => Promise<Actor>;
    photos: AdminPhotoService;
    catalog: AdminCatalogService;
  },
): void {
  /**
   * Identifica quem está logado e exige admin antes de ler o corpo.
   *
   * @throws DomainError com UNAUTHENTICATED ou FORBIDDEN
   */
  const adminOf = async (request: FastifyRequest): Promise<Actor> => {
    const actor = await deps.actorOf(request);
    deps.photos.assertAdmin(actor);
    return actor;
  };

  app.put('/admin/professionals/:id/photo', async (request) => {
    const actor = await adminOf(request);
    const { id } = parseInput(adminIdParamsSchema, request.params);
    const { imageId } = parseInput(adminProfessionalPhotoBodySchema, request.body);
    await deps.photos.setProfessionalPhoto(actor, id, imageId);
    const professional = (await deps.catalog.listProfessionals(actor)).find((person) => person.id === id);
    return { professional };
  });

  app.put('/admin/settings/images', async (request): Promise<AdminSiteImagesResponse> => {
    const actor = await adminOf(request);
    return {
      images: await deps.photos.setSiteImages(actor, parseInput(adminSiteImagesBodySchema, request.body)),
    };
  });

  app.get('/admin/gallery', async (request): Promise<AdminGalleryListResponse> => {
    const actor = await adminOf(request);
    return { photos: await deps.photos.listGallery(actor) };
  });

  app.post('/admin/gallery', async (request, reply): Promise<AdminGalleryPhotoResponse> => {
    const actor = await adminOf(request);
    const body = parseInput(adminGalleryBodySchema, request.body);
    void reply.status(201);
    return {
      photo: await deps.photos.addToGallery(actor, { ...body, professionalId: body.professionalId ?? null }),
    };
  });

  app.put('/admin/gallery/order', async (request, reply) => {
    const actor = await adminOf(request);
    await deps.photos.orderGallery(actor, parseInput(adminOrderBodySchema, request.body).ids);
    return reply.status(204).send();
  });

  app.put('/admin/gallery/:id', async (request): Promise<AdminGalleryPhotoResponse> => {
    const actor = await adminOf(request);
    const { id } = parseInput(adminIdParamsSchema, request.params);
    const body = parseInput(adminGalleryUpdateBodySchema, request.body);
    return {
      photo: await deps.photos.updateGallery(actor, id, {
        ...body,
        professionalId: body.professionalId ?? null,
      }),
    };
  });

  app.delete('/admin/gallery/:id', async (request, reply) => {
    const actor = await adminOf(request);
    const { id } = parseInput(adminIdParamsSchema, request.params);
    await deps.photos.removeFromGallery(actor, id);
    return reply.status(204).send();
  });
}
