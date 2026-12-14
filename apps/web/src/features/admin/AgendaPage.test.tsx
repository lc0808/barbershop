import type { StaffUserView } from '@barbershop/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { renderRoutes } from '../../test/render';
import { ADMIN, day, RAFAEL_USER } from '../../test/admin';
import { server } from '../../test/server';
import { AgendaPage } from './AgendaPage';

let requested: string[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T11:00:00Z'));
  requested = [];
  server.use(
    http.get(`${API_URL}/admin/agenda`, ({ request }) => {
      const date = new URL(request.url).searchParams.get('date') ?? '';
      requested.push(date);
      return HttpResponse.json(day(date));
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

/** Abre a agenda na URL dada com o usuário informado. */
function open(user: StaffUserView, url = '/painel'): void {
  renderRoutes(
    [
      { path: '/painel', element: <AgendaPage user={user} /> },
      { path: '/painel/entrar', element: <p>tela de login</p> },
    ],
    url,
  );
}

describe('AgendaPage', () => {
  it('abre no dia de hoje do estabelecimento e navega entre os dias', async () => {
    // Arrange
    const user = userEvent.setup();
    open(ADMIN);
    expect(await screen.findByRole('heading', { name: 'Terça, 15 de dezembro' })).toBeInTheDocument();

    // Act
    await user.click(screen.getByRole('button', { name: 'Próximo dia' }));
    await screen.findByRole('heading', { name: 'Quarta, 16 de dezembro' });
    await user.click(screen.getByRole('button', { name: 'Hoje' }));

    // Assert
    expect(await screen.findByRole('heading', { name: 'Terça, 15 de dezembro' })).toBeInTheDocument();
    expect(requested).toEqual(['2026-12-15', '2026-12-16', '2026-12-15']);
  });

  it('abre a data pedida na URL', async () => {
    // Act
    open(ADMIN, '/painel?data=2026-12-18');

    // Assert
    expect(await screen.findByRole('heading', { name: 'Sexta, 18 de dezembro' })).toBeInTheDocument();
    expect(requested).toEqual(['2026-12-18']);
  });

  it('mostra uma coluna por profissional com agendamentos e bloqueios, sem os cancelados', async () => {
    // Act
    open(ADMIN);

    // Assert
    const columns = await screen.findByRole('region', { name: 'Agenda por profissional' });
    const rafael = within(columns).getByRole('group', { name: 'Rafael' });
    const diego = within(columns).getByRole('group', { name: 'Diego' });
    expect(within(rafael).getByText('Carlos Lima')).toBeInTheDocument();
    expect(within(rafael).getByText('09:30–10:10')).toBeInTheDocument();
    expect(within(rafael).queryByText('Pedro Cancelado')).not.toBeInTheDocument();
    expect(within(diego).getByText('Bruno Alves')).toBeInTheDocument();
    expect(within(diego).getByText('Almoço')).toBeInTheDocument();
  });

  it('mostra os cancelados quando pedido', async () => {
    // Arrange
    const user = userEvent.setup();
    open(ADMIN);
    await screen.findByRole('region', { name: 'Agenda por profissional' });

    // Act
    await user.click(screen.getByRole('checkbox', { name: 'Mostrar cancelados' }));

    // Assert
    expect(screen.getAllByText('Pedro Cancelado').length).toBeGreaterThan(0);
  });

  it('no celular lista por horário e filtra por profissional', async () => {
    // Arrange
    const user = userEvent.setup();
    open(ADMIN);
    const list = await screen.findByRole('region', { name: 'Agenda em lista' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      expect.stringContaining('09:30'),
      expect.stringContaining('10:00'),
      expect.stringContaining('11:00'),
    ]);

    // Act
    await user.click(within(list).getByRole('button', { name: 'Diego' }));

    // Assert
    expect(within(list).queryByText('Carlos Lima')).not.toBeInTheDocument();
    expect(within(list).getByText('Bruno Alves')).toBeInTheDocument();
    expect(within(list).getByText('Almoço')).toBeInTheDocument();
  });

  it('para o profissional não mostra o filtro de profissionais', async () => {
    // Act
    open(RAFAEL_USER);

    // Assert
    const list = await screen.findByRole('region', { name: 'Agenda em lista' });
    expect(within(list).queryByRole('group', { name: 'Profissional' })).not.toBeInTheDocument();
  });

  it('avisa quando o dia não tem agendamentos', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/admin/agenda`, ({ request }) =>
        HttpResponse.json({ ...day(new URL(request.url).searchParams.get('date') ?? ''), bookings: [] }),
      ),
    );

    // Act
    open(ADMIN);

    // Assert
    expect(await screen.findByText('Nenhum agendamento neste dia.')).toBeInTheDocument();
  });

  it('sai do painel e volta para o login', async () => {
    // Arrange
    const user = userEvent.setup();
    let loggedOut = false;
    server.use(
      http.post(`${API_URL}/admin/auth/logout`, () => {
        loggedOut = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    open(ADMIN);

    // Act
    await user.click(await screen.findByRole('button', { name: 'Sair' }));

    // Assert
    expect(await screen.findByText('tela de login')).toBeInTheDocument();
    expect(loggedOut).toBe(true);
  });
});
