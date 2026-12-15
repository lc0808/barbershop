import {
  adminAgendaQuerySchema,
  adminBookingParamsSchema,
  adminCreateBookingBodySchema,
  adminRescheduleBodySchema,
  adminSlotsQuerySchema,
  adminStatusBodySchema,
  loginBodySchema,
  logoutQuerySchema,
  type AdminBookingResponse,
  type AdminBookingView,
  type AdminDayResponse,
  type ListSlotsResponse,
  type SessionResponse,
} from '@barbershop/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AdminAgendaService } from '../application/AdminAgendaService.js';
import type { AdminBookingService } from '../application/AdminBookingService.js';
import type { AuthService } from '../application/AuthService.js';
import type { Actor, AgendaBooking } from '../application/ports.js';
import { parseInput } from './errors.js';
import { clearSessionCookie, originGuard, sessionToken, setSessionCookie } from './session.js';

export interface AdminRoutesDeps {
  auth: AuthService;
  agenda: AdminAgendaService;
  bookings: AdminBookingService;
  allowedOrigins: readonly string[];
  secureCookies: boolean;
  loginRateLimit: { max: number; timeWindowMs: number };
}

/** Converte Instant em ISO 8601 UTC para a resposta. */
function iso(instant: number): string {
  return new Date(instant).toISOString();
}

/** Formato do contrato para um agendamento no painel: serviços sem preço unitário e valor total. */
function toBookingView(booking: AgendaBooking): AdminBookingView {
  return {
    ...booking,
    startsAt: iso(booking.startsAt),
    endsAt: iso(booking.endsAt),
    services: booking.services.map(({ id, name }) => ({ id, name })),
    priceCents: booking.services.reduce((total, service) => total + service.priceCents, 0),
  };
}

/** Rotas do painel da equipe; toda mudança passa pelo guarda de Origin e toda rota, menos o login, exige sessão. */
export function registerAdminRoutes(app: FastifyInstance, deps: AdminRoutesDeps): void {
  app.addHook('onRequest', originGuard(deps.allowedOrigins));

  /**
   * Identifica quem está logado.
   *
   * @throws DomainError com UNAUTHENTICATED
   */
  const actorOf = (request: FastifyRequest): Promise<Actor> => deps.auth.authenticate(sessionToken(request));

  /**
   * Lê o id do agendamento da URL.
   *
   * @throws DomainError com VALIDATION_ERROR
   */
  const bookingId = (request: FastifyRequest): string =>
    parseInput(adminBookingParamsSchema, request.params).id;

  app.post(
    '/admin/auth/login',
    { config: { rateLimit: { max: deps.loginRateLimit.max, timeWindow: deps.loginRateLimit.timeWindowMs } } },
    async (request, reply): Promise<SessionResponse> => {
      const body = parseInput(loginBodySchema, request.body);
      const { user, token } = await deps.auth.login(body.email, body.password);
      setSessionCookie(reply, token, deps.secureCookies);
      return { user };
    },
  );

  app.post('/admin/auth/logout', async (request, reply) => {
    const query = parseInput(logoutQuerySchema, request.query);
    await deps.auth.logout(sessionToken(request), query.all === '1');
    clearSessionCookie(reply, deps.secureCookies);
    return reply.status(204).send();
  });

  app.get('/admin/auth/me', async (request): Promise<SessionResponse> => {
    return { user: await deps.auth.me(sessionToken(request)) };
  });

  app.get('/admin/agenda', async (request): Promise<AdminDayResponse> => {
    const actor = await actorOf(request);
    const query = parseInput(adminAgendaQuerySchema, request.query);
    const day = await deps.agenda.day(actor, query.date, query.professionalId);
    return {
      ...day,
      professionals: day.professionals.map((professional) => ({
        ...professional,
        timeOff: professional.timeOff.map((block) => ({
          startsAt: iso(block.startsAt),
          endsAt: iso(block.endsAt),
          reason: block.reason,
        })),
      })),
      bookings: day.bookings.map(toBookingView),
    };
  });

  app.get('/admin/slots', async (request): Promise<ListSlotsResponse> => {
    const actor = await actorOf(request);
    const query = parseInput(adminSlotsQuerySchema, request.query);
    const slots = await deps.bookings.slots(actor, query);
    return {
      slots: slots.map((slot) => ({ startsAt: iso(slot.startsAt), professionalIds: slot.professionalIds })),
    };
  });

  app.post('/admin/bookings', async (request, reply): Promise<AdminBookingResponse> => {
    const actor = await actorOf(request);
    const body = parseInput(adminCreateBookingBodySchema, request.body);
    const booking = await deps.bookings.create(actor, { ...body, startsAt: Date.parse(body.startsAt) });
    void reply.status(201);
    return { booking: toBookingView(booking) };
  });

  app.post('/admin/bookings/:id/cancel', async (request): Promise<AdminBookingResponse> => {
    const actor = await actorOf(request);
    return { booking: toBookingView(await deps.bookings.cancel(actor, bookingId(request))) };
  });

  app.post('/admin/bookings/:id/reschedule', async (request): Promise<AdminBookingResponse> => {
    const actor = await actorOf(request);
    const id = bookingId(request);
    const body = parseInput(adminRescheduleBodySchema, request.body);
    const booking = await deps.bookings.reschedule(actor, id, {
      startsAt: Date.parse(body.startsAt),
      professionalId: body.professionalId,
    });
    return { booking: toBookingView(booking) };
  });

  app.post('/admin/bookings/:id/status', async (request): Promise<AdminBookingResponse> => {
    const actor = await actorOf(request);
    const id = bookingId(request);
    const body = parseInput(adminStatusBodySchema, request.body);
    return { booking: toBookingView(await deps.bookings.setStatus(actor, id, body.status)) };
  });
}
