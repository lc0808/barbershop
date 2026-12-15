import { ErrorCode, type ErrorResponse } from '@barbershop/contracts';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { DomainError } from '../application/errors.js';

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  INVALID_PHONE: 400,
  NOT_FOUND: 404,
  SERVICE_NOT_FOUND: 404,
  PROFESSIONAL_NOT_FOUND: 404,
  SERVICE_NOT_OFFERED: 422,
  SLOT_UNAVAILABLE: 409,
  SLOT_TAKEN: 409,
  BOOKING_LIMIT_REACHED: 409,
  BOOKING_NOT_ACTIVE: 409,
  CHANGE_WINDOW_CLOSED: 409,
  RATE_LIMITED: 429,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NOT_STARTED: 409,
  INVALID_COMBO: 422,
  EMAIL_TAKEN: 409,
  ACCESS_EXISTS: 409,
  LAST_ADMIN: 409,
  FILE_TOO_LARGE: 413,
  UNSUPPORTED_IMAGE: 415,
  IMAGE_NOT_FOUND: 404,
  GALLERY_FULL: 409,
  INTERNAL: 500,
};

/**
 * Valida um valor de entrada com o schema do contrato.
 *
 * @throws DomainError com VALIDATION_ERROR quando o valor não segue o schema
 */
export function parseInput<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) throw new DomainError(ErrorCode.VALIDATION_ERROR);
  return result.data;
}

/** Envia o envelope de erro padrão com o status HTTP do código. */
export function sendError(reply: FastifyReply, code: ErrorCode): FastifyReply {
  const body: ErrorResponse = { error: { code } };
  return reply.status(STATUS_BY_CODE[code]).send(body);
}

/** Traduz qualquer erro para o envelope padrão; só erros inesperados são registrados como `error`. */
export function handleError(
  error: FastifyError | DomainError,
  request: FastifyRequest,
  reply: FastifyReply,
): FastifyReply {
  if (error instanceof DomainError) return sendError(reply, error.code);
  const status = error.statusCode ?? 500;
  if (status === 429) return sendError(reply, ErrorCode.RATE_LIMITED);
  if (status >= 400 && status < 500) return sendError(reply, ErrorCode.VALIDATION_ERROR);
  request.log.error({ err: error }, 'Erro inesperado');
  return sendError(reply, ErrorCode.INTERNAL);
}
