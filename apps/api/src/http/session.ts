import type { FastifyReply, FastifyRequest } from 'fastify';
import { SESSION_TTL_MS } from '../application/AuthService.js';
import { DomainError } from '../application/errors.js';

export const SESSION_COOKIE = 'sid';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Lê o token de sessão do cookie da requisição. */
export function sessionToken(request: FastifyRequest): string | undefined {
  return request.cookies[SESSION_COOKIE] || undefined;
}

/** Grava o cookie de sessão: httpOnly, SameSite=Lax, Secure fora de dev, válido por 14 dias. */
export function setSessionCookie(reply: FastifyReply, token: string, secure: boolean): void {
  void reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  });
}

/** Apaga o cookie de sessão no navegador. */
export function clearSessionCookie(reply: FastifyReply, secure: boolean): void {
  void reply.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure, path: '/' });
}

/**
 * Cria o guarda contra CSRF: mudanças no painel só valem com o header Origin de um site permitido.
 *
 * @throws DomainError com FORBIDDEN quando o Origin falta ou é de outro site
 */
export function originGuard(allowed: readonly string[]): (request: FastifyRequest) => Promise<void> {
  return async (request) => {
    if (SAFE_METHODS.has(request.method)) return;
    const origin = request.headers.origin;
    if (!origin || !allowed.includes(origin)) {
      request.log.warn({ reason: 'FORBIDDEN_ORIGIN' }, 'Mudança no painel recusada');
      throw new DomainError('FORBIDDEN');
    }
  };
}
