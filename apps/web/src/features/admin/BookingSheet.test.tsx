import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { ADMIN, day } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { server } from '../../test/server';
import { AgendaPage } from './AgendaPage';

const DATE = '2026-12-15';
let agendaCalls: number;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T11:00:00Z'));
  agendaCalls = 0;
  server.use(
    http.get(`${API_URL}/admin/agenda`, () => {
      agendaCalls += 1;
      const base = day(DATE);
      return HttpResponse.json({
        ...base,
        bookings: base.bookings.map((booking) =>
          booking.id === 'b1' ? { ...booking, notes: 'Prefere máquina 2' } : booking,
        ),
      });
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

/** Abre a agenda e o agendamento do cliente pela lista. */
async function openBooking(name: string) {
  const user = userEvent.setup();
  renderRoutes([{ path: '/painel', element: <AgendaPage user={ADMIN} /> }], '/painel');
  const list = await screen.findByRole('region', { name: 'Agenda em lista' });
  await user.click(within(list).getByRole('button', { name: new RegExp(name) }));
  return { user, dialog: await screen.findByRole('dialog') };
}

describe('detalhes do agendamento', () => {
  it('mostra serviços, valor, profissional, observação e o WhatsApp do cliente', async () => {
    // Act
    const { dialog } = await openBooking('Carlos Lima');

    // Assert
    expect(within(dialog).getByRole('heading', { name: 'Carlos Lima' })).toBeInTheDocument();
    expect(within(dialog).getByText('Terça, 15 de dezembro · 09:30–10:10')).toBeInTheDocument();
    expect(within(dialog).getByText('Corte')).toBeInTheDocument();
    expect(within(dialog).getByText('R$ 45')).toBeInTheDocument();
    expect(within(dialog).getByText('Rafael')).toBeInTheDocument();
    expect(within(dialog).getByText('Prefere máquina 2')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /\(11\) 98765-4321/ })).toHaveAttribute(
      'href',
      'https://wa.me/5511987654321',
    );
  });

  it('antes do horário só oferece cancelar, e cancela depois de confirmar', async () => {
    // Arrange
    let cancelled = '';
    server.use(
      http.post(`${API_URL}/admin/bookings/:id/cancel`, ({ params }) => {
        cancelled = String(params.id);
        return HttpResponse.json({
          booking: { ...day(DATE).bookings[0], status: 'cancelled', cancelledBy: 'staff' },
        });
      }),
    );
    const { user, dialog } = await openBooking('Carlos Lima');
    expect(within(dialog).queryByRole('button', { name: 'Concluído' })).not.toBeInTheDocument();
    const before = agendaCalls;

    // Act
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar agendamento' }));
    await user.click(within(dialog).getByRole('button', { name: 'Sim, cancelar' }));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('Agendamento cancelado.');
    expect(cancelled).toBe('b1');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(agendaCalls).toBeGreaterThan(before);
  });

  it('depois do início permite marcar concluído ou falta', async () => {
    // Arrange
    vi.setSystemTime(new Date('2026-12-15T12:40:00Z'));
    let body: unknown;
    server.use(
      http.post(`${API_URL}/admin/bookings/:id/status`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ booking: { ...day(DATE).bookings[0], status: 'completed' } });
      }),
    );
    const { user, dialog } = await openBooking('Carlos Lima');
    expect(within(dialog).getByRole('button', { name: 'Faltou' })).toBeInTheDocument();

    // Act
    await user.click(within(dialog).getByRole('button', { name: 'Concluído' }));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('Atendimento marcado como concluído.');
    expect(body).toEqual({ status: 'completed' });
  });

  it('agendamento cancelado mostra quem cancelou e não tem ações', async () => {
    // Arrange
    const user = userEvent.setup();
    renderRoutes([{ path: '/painel', element: <AgendaPage user={ADMIN} /> }], '/painel');
    await user.click(await screen.findByRole('checkbox', { name: 'Mostrar cancelados' }));
    const list = screen.getByRole('region', { name: 'Agenda em lista' });

    // Act
    await user.click(within(list).getByRole('button', { name: /Pedro Cancelado/ }));

    // Assert
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Cancelado pelo cliente')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Cancelar agendamento' })).not.toBeInTheDocument();
  });

  it('mostra o erro da API sem fechar', async () => {
    // Arrange
    server.use(
      http.post(`${API_URL}/admin/bookings/:id/cancel`, () =>
        HttpResponse.json({ error: { code: 'BOOKING_NOT_ACTIVE' } }, { status: 409 }),
      ),
    );
    const { user, dialog } = await openBooking('Carlos Lima');

    // Act
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar agendamento' }));
    await user.click(within(dialog).getByRole('button', { name: 'Sim, cancelar' }));

    // Assert
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Este agendamento não está mais ativo.',
    );
  });

  it('fecha com Esc e devolve o foco ao cartão', async () => {
    // Arrange
    const { user } = await openBooking('Carlos Lima');

    // Act
    await user.keyboard('{Escape}');

    // Assert
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const list = screen.getByRole('region', { name: 'Agenda em lista' });
    expect(within(list).getByRole('button', { name: /Carlos Lima/ })).toHaveFocus();
  });
});
