import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_URL } from '../../lib/api';
import { renderRoutes } from '../../test/render';
import { server } from '../../test/server';
import { LoginPage } from './LoginPage';

const USER = {
  id: 'u1',
  email: 'dono@barbearia.com',
  role: 'admin',
  professionalId: null,
  name: 'dono@barbearia.com',
};

/** Sem sessão aberta. */
function anonymous(): void {
  server.use(
    http.get(`${API_URL}/admin/auth/me`, () =>
      HttpResponse.json({ error: { code: 'UNAUTHENTICATED' } }, { status: 401 }),
    ),
  );
}

/** Abre o login na URL dada, com destinos de teste. */
function open(url: string): void {
  renderRoutes(
    [
      { path: '/painel/entrar', element: <LoginPage /> },
      { path: '/painel', element: <p>agenda</p> },
      { path: '/painel/outra', element: <p>outra página do painel</p> },
    ],
    url,
  );
}

/** Preenche e envia o formulário de login. */
async function submit(email: string, password: string): Promise<void> {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('E-mail'), email);
  await user.type(screen.getByLabelText('Senha'), password);
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
}

describe('LoginPage', () => {
  it('entra e volta para a página que a pessoa queria abrir', async () => {
    // Arrange
    anonymous();
    let body: unknown;
    server.use(
      http.post(`${API_URL}/admin/auth/login`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ user: USER });
      }),
    );
    open('/painel/entrar?voltar=%2Fpainel%2Foutra');

    // Act
    await submit('dono@barbearia.com', 'segredo-123');

    // Assert
    expect(await screen.findByText('outra página do painel')).toBeInTheDocument();
    expect(body).toEqual({ email: 'dono@barbearia.com', password: 'segredo-123' });
  });

  it('ignora destino fora do painel e vai para a agenda', async () => {
    // Arrange
    anonymous();
    server.use(http.post(`${API_URL}/admin/auth/login`, () => HttpResponse.json({ user: USER })));
    open('/painel/entrar?voltar=https%3A%2F%2Fgolpe.example');

    // Act
    await submit('dono@barbearia.com', 'segredo-123');

    // Assert
    expect(await screen.findByText('agenda')).toBeInTheDocument();
  });

  it('mostra o erro de credenciais e mantém o e-mail digitado', async () => {
    // Arrange
    anonymous();
    server.use(
      http.post(`${API_URL}/admin/auth/login`, () =>
        HttpResponse.json({ error: { code: 'INVALID_CREDENTIALS' } }, { status: 401 }),
      ),
    );
    open('/painel/entrar');

    // Act
    await submit('dono@barbearia.com', 'errada');

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
    expect(screen.getByLabelText('E-mail')).toHaveValue('dono@barbearia.com');
    expect(screen.getByLabelText('Senha')).toHaveValue('');
  });

  it('avisa quando houve tentativas demais', async () => {
    // Arrange
    anonymous();
    server.use(
      http.post(`${API_URL}/admin/auth/login`, () =>
        HttpResponse.json({ error: { code: 'RATE_LIMITED' } }, { status: 429 }),
      ),
    );
    open('/painel/entrar');

    // Act
    await submit('dono@barbearia.com', 'errada');

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas seguidas');
  });

  it('pede e-mail e senha antes de chamar a API', async () => {
    // Arrange
    anonymous();
    let called = false;
    server.use(
      http.post(`${API_URL}/admin/auth/login`, () => {
        called = true;
        return HttpResponse.json({ user: USER });
      }),
    );
    open('/painel/entrar');
    const user = userEvent.setup();

    // Act
    await user.click(await screen.findByRole('button', { name: 'Entrar' }));

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('Informe o e-mail e a senha.');
    expect(called).toBe(false);
  });

  it('quem já tem sessão vai direto para a agenda', async () => {
    // Arrange
    server.use(http.get(`${API_URL}/admin/auth/me`, () => HttpResponse.json({ user: USER })));

    // Act
    open('/painel/entrar');

    // Assert
    expect(await screen.findByText('agenda')).toBeInTheDocument();
  });
});
