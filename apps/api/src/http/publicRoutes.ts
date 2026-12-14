import {
  createBookingBodySchema,
  listSlotsQuerySchema,
  rescheduleBodySchema,
  type CreateBookingResponse,
  type ListSlotsResponse,
  type ManageBookingResponse,
} from '@barbershop/contracts';
import type { FastifyInstance } from 'fastify';
import type { BookingService } from '../application/BookingService.js';
import type { ManageBookingService, ManagedBookingResult } from '../application/ManageBookingService.js';
import type { BookingWriter, Clock, ScheduleReader, TokenService } from '../application/ports.js';
import type { SlotService } from '../application/SlotService.js';
import { buildBookingIcs } from '../infra/ics.js';
import { parseInput, sendError } from './errors.js';

export interface PublicRoutesDeps {
  slots: SlotService;
  bookings: BookingService;
  manage: ManageBookingService;
  schedule: ScheduleReader;
  writer: BookingWriter;
  tokens: TokenService;
  clock: Clock;
  bookingRateLimit: { max: number; timeWindowMs: number };
}

/** Converte Instant em ISO 8601 UTC para a resposta. */
function iso(instant: number): string {
  return new Date(instant).toISOString();
}

/** Converte o resultado do gerenciamento para o formato do contrato. */
function toManageResponse(result: ManagedBookingResult): ManageBookingResponse {
  return {
    booking: {
      ...result.booking,
      startsAt: iso(result.booking.startsAt),
      endsAt: iso(result.booking.endsAt),
      services: result.booking.services.map(({ id, name, durationMin, priceCents }) => ({
        id,
        name,
        durationMin,
        priceCents,
      })),
    },
    canChange: result.canChange,
    changeDeadline: iso(result.changeDeadline),
    business: result.business,
  };
}

/** Rotas públicas do site de agendamento: horários livres, confirmação e arquivo de agenda. */
export function registerPublicRoutes(app: FastifyInstance, deps: PublicRoutesDeps): void {
  app.get('/public/slots', async (request): Promise<ListSlotsResponse> => {
    const query = parseInput(listSlotsQuerySchema, request.query);
    const slots = await deps.slots.list(query);
    return {
      slots: slots.map((slot) => ({ startsAt: iso(slot.startsAt), professionalIds: slot.professionalIds })),
    };
  });

  app.post(
    '/public/bookings',
    {
      config: {
        rateLimit: { max: deps.bookingRateLimit.max, timeWindow: deps.bookingRateLimit.timeWindowMs },
      },
    },
    async (request, reply) => {
      const body = parseInput(createBookingBodySchema, request.body);
      const created = await deps.bookings.create({ ...body, startsAt: Date.parse(body.startsAt) });
      const response: CreateBookingResponse = {
        manageToken: created.manageToken,
        icsUrl: `/public/bookings/${created.manageToken}/ics`,
        booking: {
          ...created.booking,
          startsAt: iso(created.booking.startsAt),
          endsAt: iso(created.booking.endsAt),
          services: created.booking.services.map(({ id, name, durationMin, priceCents }) => ({
            id,
            name,
            durationMin,
            priceCents,
          })),
        },
      };
      return reply.status(201).send(response);
    },
  );

  app.get<{ Params: { token: string } }>('/public/bookings/:token/ics', async (request, reply) => {
    const booking = await deps.writer.findByTokenHash(deps.tokens.hash(request.params.token));
    if (!booking) return sendError(reply, 'NOT_FOUND');
    const settings = await deps.schedule.getSettings();
    return reply
      .header('content-type', 'text/calendar; charset=utf-8')
      .header('content-disposition', 'attachment; filename="agendamento.ics"')
      .send(buildBookingIcs(booking, settings.name, deps.clock.now()));
  });

  const limited = {
    config: { rateLimit: { max: deps.bookingRateLimit.max, timeWindow: deps.bookingRateLimit.timeWindowMs } },
  };

  app.get<{ Params: { token: string } }>('/public/bookings/:token', limited, async (request) =>
    toManageResponse(await deps.manage.view(request.params.token)),
  );

  app.post<{ Params: { token: string } }>('/public/bookings/:token/cancel', limited, async (request) =>
    toManageResponse(await deps.manage.cancel(request.params.token)),
  );

  app.post<{ Params: { token: string } }>('/public/bookings/:token/reschedule', limited, async (request) => {
    const body = parseInput(rescheduleBodySchema, request.body);
    const result = await deps.manage.reschedule(request.params.token, {
      startsAt: Date.parse(body.startsAt),
      professionalId: body.professionalId,
    });
    return toManageResponse(result);
  });
}
