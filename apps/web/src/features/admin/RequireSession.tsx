import type { StaffUserView } from '@barbershop/contracts';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { errorMessage } from '../../lib/errors';
import { useSession } from './useSession';

/** Só mostra o conteúdo com sessão; sem ela, leva ao login guardando a página pedida. */
export function RequireSession({ children }: { children: (user: StaffUserView) => ReactNode }) {
  const session = useSession();
  const location = useLocation();
  if (session.isPending)
    return (
      <p role="status" className="p-8 text-center text-muted">
        {UI_MESSAGES.ADMIN.LOADING}
      </p>
    );
  if (session.isError)
    return (
      <p role="alert" className="p-8 text-center text-red">
        {errorMessage(session.error instanceof Error ? session.error.message : 'INTERNAL')}
      </p>
    );
  if (!session.data) {
    const back = `${location.pathname}${location.search}`;
    return <Navigate to={`/painel/entrar?voltar=${encodeURIComponent(back)}`} replace />;
  }
  return <>{children(session.data)}</>;
}
