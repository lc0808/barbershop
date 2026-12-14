import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { API_URL } from '../../lib/api';
import { renderRoutes } from '../../test/render';
import { server } from '../../test/server';
import { RequireSession } from './RequireSession';

describe('RequireSession', () => {
  it('sem sessão leva ao login guardando a página pedida', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/admin/auth/me`, () =>
        HttpResponse.json({ error: { code: 'UNAUTHENTICATED' } }, { status: 401 }),
      ),
    );

    // Act
    renderRoutes(
      [
        { path: '/painel', element: <RequireSession>{() => <p>agenda</p>}</RequireSession> },
        { path: '/painel/entrar', element: <LoginTarget /> },
      ],
      '/painel?data=2026-12-15',
    );

    // Assert
    expect(await screen.findByText('voltar=/painel?data=2026-12-15')).toBeInTheDocument();
  });

  it('com sessão mostra o painel com o usuário logado', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/admin/auth/me`, () =>
        HttpResponse.json({
          user: { id: 'u1', email: 'a@b.co', role: 'admin', professionalId: null, name: 'Dono' },
        }),
      ),
    );

    // Act
    renderRoutes(
      [{ path: '/painel', element: <RequireSession>{(user) => <p>olá, {user.name}</p>}</RequireSession> }],
      '/painel',
    );

    // Assert
    expect(await screen.findByText('olá, Dono')).toBeInTheDocument();
  });
});

/** Página de login de teste: mostra o destino recebido. */
function LoginTarget() {
  const params = new URLSearchParams(useLocation().search);
  return <p>voltar={params.get('voltar')}</p>;
}
