import type { FastifyInstance } from 'fastify';
import type { CatalogService } from '../application/CatalogService.js';

const CACHE = 'public, max-age=60';

/** Rotas públicas de leitura do catálogo, com cache HTTP curto. */
export function registerCatalogRoutes(app: FastifyInstance, catalog: CatalogService): void {
  app.get('/public/business', async (_request, reply) =>
    reply.header('cache-control', CACHE).send(await catalog.business()),
  );
  app.get('/public/services', async (_request, reply) =>
    reply.header('cache-control', CACHE).send(await catalog.services()),
  );
  app.get('/public/professionals', async (_request, reply) =>
    reply.header('cache-control', CACHE).send(await catalog.professionals()),
  );
  app.get('/public/faq', async (_request, reply) =>
    reply.header('cache-control', CACHE).send(await catalog.faq()),
  );
  app.get('/public/gallery', async (_request, reply) =>
    reply.header('cache-control', CACHE).send(await catalog.gallery()),
  );
}
