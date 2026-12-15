import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyBaseLogger, type FastifyInstance } from 'fastify';
import { AdminAgendaService } from './application/AdminAgendaService.js';
import { AdminTimeOffService } from './application/AdminTimeOffService.js';
import { TimeOffRepository } from './infra/db/TimeOffRepository.js';
import { AdminHoursService } from './application/AdminHoursService.js';
import { AdminCatalogService } from './application/AdminCatalogService.js';
import { AdminCatalogRepository } from './infra/db/AdminCatalogRepository.js';
import { WorkingHoursRepository } from './infra/db/WorkingHoursRepository.js';
import { AdminBookingService } from './application/AdminBookingService.js';
import { AuthService } from './application/AuthService.js';
import { BookingService } from './application/BookingService.js';
import { CatalogService } from './application/CatalogService.js';
import { ManageBookingService } from './application/ManageBookingService.js';
import type {
  Clock,
  PasswordHasher,
  TokenService,
  RandomSource,
  ImageProcessor,
} from './application/ports.js';
import { SlotService } from './application/SlotService.js';
import { registerAdminRoutes } from './http/adminRoutes.js';
import { registerCatalogRoutes } from './http/catalogRoutes.js';
import { handleError, sendError } from './http/errors.js';
import { registerPublicRoutes } from './http/publicRoutes.js';
import { BookingRepository } from './infra/db/BookingRepository.js';
import { Argon2Hasher } from './infra/argon2.js';
import { AdminAgendaRepository } from './infra/db/AdminAgendaRepository.js';
import { CatalogRepository } from './infra/db/CatalogRepository.js';
import type { Database } from './infra/db/client.js';
import { ScheduleRepository } from './infra/db/ScheduleRepository.js';
import { StaffRepository } from './infra/db/StaffRepository.js';
import { CryptoRandom, CryptoTokens, SystemClock } from './infra/system.js';
import { AdminStaffService } from './application/AdminStaffService.js';
import multipart from '@fastify/multipart';
import { ImageService } from './application/ImageService.js';
import { AdminPhotoService } from './application/AdminPhotoService.js';
import { PhotoRepository } from './infra/db/PhotoRepository.js';
import { ImageRepository } from './infra/db/ImageRepository.js';
import { SharpImageProcessor } from './infra/sharpImages.js';
import { AdminSettingsService } from './application/AdminSettingsService.js';
import { AdminSettingsRepository } from './infra/db/AdminSettingsRepository.js';

export interface AppDependencies {
  db: Database;
  logger?: FastifyBaseLogger;
  clock?: Clock;
  tokens?: TokenService;
  corsOrigins?: string[];
  bookingRateLimit?: { max: number; timeWindowMs: number };
  loginRateLimit?: { max: number; timeWindowMs: number };
  imageUploadRateLimit?: { max: number; timeWindowMs: number };
  imageProcessor?: ImageProcessor;
  passwordHasher?: PasswordHasher;
  random?: RandomSource;
  secureCookies?: boolean;
  /** Atrás de proxy (Render, Vercel): usa o IP do visitante em `x-forwarded-for` no limite por IP. */
  trustProxy?: boolean;
}

/**
 * Monta a aplicação HTTP (rotas, CORS, rate limit e erros padronizados) com as dependências injetadas, sem abrir porta.
 */
export function buildApp(deps: AppDependencies): FastifyInstance {
  const trustProxy = deps.trustProxy ?? false;
  const app = Fastify(
    deps.logger ? { loggerInstance: deps.logger, trustProxy } : { logger: false, trustProxy },
  );
  const clock = deps.clock ?? new SystemClock();
  const tokens = deps.tokens ?? new CryptoTokens();
  const schedule = new ScheduleRepository(deps.db);
  const writer = new BookingRepository(deps.db);
  const slots = new SlotService(schedule, clock);
  const bookings = new BookingService(writer, slots, clock, tokens, app.log);
  const manage = new ManageBookingService(schedule, writer, slots, clock, tokens, app.log);

  void app.register(cors, { origin: deps.corsOrigins ?? false });
  void app.register(cookie);
  void app.register(multipart);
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
  const agendaReader = new AdminAgendaRepository(deps.db);
  const staffStore = new StaffRepository(deps.db);
  const hasher = deps.passwordHasher ?? new Argon2Hasher();
  const auth = new AuthService(staffStore, hasher, tokens, clock, app.log);
  void app.register(async (scope) => {
    registerAdminRoutes(scope, {
      auth,
      agenda: new AdminAgendaService(agendaReader, schedule),
      bookings: new AdminBookingService(
        bookings,
        writer,
        writer,
        agendaReader,
        schedule,
        slots,
        clock,
        app.log,
      ),
      timeOff: new AdminTimeOffService(
        new TimeOffRepository(deps.db),
        agendaReader,
        schedule,
        clock,
        app.log,
      ),
      hours: new AdminHoursService(
        new WorkingHoursRepository(deps.db),
        agendaReader,
        schedule,
        clock,
        app.log,
      ),
      catalog: new AdminCatalogService(new AdminCatalogRepository(deps.db), agendaReader, clock, app.log),
      staff: new AdminStaffService(staffStore, hasher, deps.random ?? new CryptoRandom(), app.log),
      settings: new AdminSettingsService(new AdminSettingsRepository(deps.db), app.log),
      allowedOrigins: deps.corsOrigins ?? [],
      secureCookies: deps.secureCookies ?? false,
      loginRateLimit: deps.loginRateLimit ?? { max: 5, timeWindowMs: 60_000 },
      images: new ImageService(
        new ImageRepository(deps.db),
        deps.imageProcessor ?? new SharpImageProcessor(),
        clock,
        app.log,
      ),
      photos: new AdminPhotoService(new PhotoRepository(deps.db), app.log),
      imageUploadRateLimit: deps.imageUploadRateLimit ?? { max: 30, timeWindowMs: 60_000 },
    });
  });

  return app;
}
