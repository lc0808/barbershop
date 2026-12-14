import type { StaffUserView } from '@barbershop/contracts';
import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '../../lib/api';

export const SESSION_KEY = ['admin', 'session'] as const;

/**
 * Busca quem está logado no painel; sem sessão devolve `null`.
 *
 * @throws ApiError para falhas que não sejam falta de sessão
 */
async function fetchSession(): Promise<StaffUserView | null> {
  try {
    return (await api.me()).user;
  } catch (error) {
    if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') return null;
    throw error;
  }
}

/** Sessão atual do painel (`null` quando ninguém está logado). */
export function useSession() {
  return useQuery({ queryKey: SESSION_KEY, queryFn: fetchSession, staleTime: 60_000 });
}

/** Aceita como destino pós-login só caminhos do próprio painel (evita redirecionar para outro site). */
export function safeReturnPath(value: string | null): string {
  return value && /^\/painel(\/|\?|$)/.test(value) ? value : '/painel';
}
