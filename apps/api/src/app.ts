import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { ErrorCode, type ErrorResponse } from '@barbershop/contracts';

export interface AppOptions {
  logger?: FastifyServerOptions['logger'];
}

/**
 * Monta a aplicação HTTP com rotas e tratamento de erros padronizado, sem abrir porta.
 */
export function buildApp(options: AppOptions = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });

  app.get('/health', () => ({ status: 'ok' }));

  app.setNotFoundHandler((_request, reply) => {
    const body: ErrorResponse = { error: { code: ErrorCode.NOT_FOUND } };
    return reply.status(404).send(body);
  });

  app.setErrorHandler((err, request, reply) => {
    request.log.error({ err }, 'Erro inesperado');
    const body: ErrorResponse = { error: { code: ErrorCode.INTERNAL } };
    return reply.status(500).send(body);
  });

  return app;
}
