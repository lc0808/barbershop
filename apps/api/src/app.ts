import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyBaseLogger, type FastifyInstance } from 'fastify';
import { BookingService } from './application/BookingService.js';
import { CatalogService } from './application/CatalogService.js';
import { ManageBookingService } from './application/ManageBookingService.js';
import type { Clock, TokenService } from './application/ports.js';
import { SlotService } from './application/SlotService.js';
import { registerCatalogRoutes } from './http/catalogRoutes.js';
import { handleError, sendError } from './http/errors.js';
import { registerPublicRoutes } from './http/publicRoutes.js';
import { BookingRepository } from './infra/db/BookingRepository.js';
import { CatalogRepository } from './infra/db/CatalogRepository.js';
import type { Database } from './infra/db/client.js';
import { ScheduleRepository } from './infra/db/ScheduleRepository.js';
import { CryptoTokens, SystemClock } from './infra/system.js';

export interface AppDependencies {
  db: Database;
  logger?: FastifyBaseLogger;
  clock?: Clock;
  tokens?: TokenService;
  corsOrigins?: string[];
  bookingRateLimit?: { max: number; timeWindowMs: number };
}

/**
 * Monta a aplicação HTTP (rotas, CORS, rate limit e erros padronizados) com as dependências injetadas, sem abrir porta.
 */
export function buildApp(deps: AppDependencies): FastifyInstance {
  const app = Fastify(deps.logger ? { loggerInstance: deps.logger } : { logger: false });
  const clock = deps.clock ?? new SystemClock();
  const tokens = deps.tokens ?? new CryptoTokens();
  const schedule = new ScheduleRepository(deps.db);
  const writer = new BookingRepository(deps.db);
  const slots = new SlotService(schedule, clock);
  const bookings = new BookingService(writer, slots, clock, tokens, app.log);
  const manage = new ManageBookingService(schedule, writer, slots, clock, tokens, app.log);

  void app.register(cors, { origin: deps.corsOrigins ?? false });
  void app.register(rateLimit, { global: false });

  app.setErrorHandler(handleError);
  app.setNotFoundHandler((_request, reply) => sendError(reply, 'NOT_FOUND'));

  app.get('/health', () => ({ status: 'ok' }));
  const catalog = new CatalogService(new CatalogRepository(deps.db));
  void app.register(async (scope) => {
    registerCatalogRoutes(scope, catalog);
    registerPublicRoutes(scope, {
      slots,
      bookings,
      manage,
      schedule,
      writer,
      tokens,
      clock,
      bookingRateLimit: deps.bookingRateLimit ?? { max: 10, timeWindowMs: 60_000 },
    });
  });

  return app;
}
