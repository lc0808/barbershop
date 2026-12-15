import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../../lib/api';
import { ADMIN, booking } from '../../test/admin';
import { renderRoute } from '../../test/render';
import { RAFAEL, server } from '../../test/server';
import { AffectedBookings } from './AffectedBookings';

let cancelled: string[];
let moved: { id: string; startsAt: string }[];

beforeEach(() => {
  cancelled = [];
  moved = [];
  server.use(
    http.post(`${API_URL}/admin/bookings/:id/cancel`, ({ params }) => {
      cancelled.push(String(params.id));
      return HttpResponse.json({
        booking: booking(String(params.id), RAFAEL, '2026-12-16T17:30:00.000Z', '2026-12-16T18:10:00.000Z', {
          status: 'cancelled',
        }),
      });
    }),
    http.get(`${API_URL}/admin/slots`, () =>
      HttpResponse.json({ slots: [{ startsAt: '2026-12-16T20:00:00.000Z', professionalIds: [RAFAEL] }] }),
    ),
    http.post(`${API_URL}/admin/bookings/:id/reschedule`, async ({ params, request }) => {
      const body = (await request.json()) as { startsAt: string };
      moved.push({ id: String(params.id), startsAt: body.startsAt });
      return HttpResponse.json({
        booking: booking(String(params.id), RAFAEL, body.startsAt, '2026-12-16T20:40:00.000Z'),
      });
    }),
  );
});

/** Mostra a lista com dois agendamentos afetados. */
function open() {
  const events = userEvent.setup();
  renderRoute(
    <AffectedBookings
      user={ADMIN}
      timeZone="America/Sao_Paulo"
      conflicts={[
        booking('b1', RAFAEL, '2026-12-16T17:30:00.000Z', '2026-12-16T18:10:00.000Z'),
        booking('b2', RAFAEL, '2026-12-16T18:30:00.000Z', '2026-12-16T19:10:00.000Z', {
          customer: { name: 'Bruno Alves', phone: '+5511912345678' },
        }),
      ]}
    />,
  );
  return events;
}

/** Linha de um cliente na lista de afetados. */
function row(name: string): HTMLElement {
  const item = within(screen.getByRole('region', { name: 'Agendamentos afetados' }))
    .getAllByRole('listitem')
    .find((element) => element.textContent?.includes(name));
  if (!item) throw new Error(`${name} ausente`);
  return item;
}

describe('AffectedBookings', () => {
  it('lista os afetados com o WhatsApp para avisar o cliente', () => {
    // Act
    open();

    // Assert
    expect(row('Carlos Lima')).toHaveTextContent('Qua, 16/12 · 14:30–15:10 · Carlos Lima');
    expect(within(row('Carlos Lima')).getByRole('link', { name: /WhatsApp/ })).toHaveAttribute(
      'href',
      expect.stringContaining('wa.me/5511987654321'),
    );
  });

  it('cancela depois de confirmar e marca a linha como cancelada', async () => {
    // Arrange
    const events = open();

    // Act
    await events.click(within(row('Carlos Lima')).getByRole('button', { name: 'Cancelar' }));
    await events.click(within(row('Carlos Lima')).getByRole('button', { name: 'Sim, cancelar' }));

    // Assert
    expect(await within(row('Carlos Lima')).findByText('Cancelado')).toBeInTheDocument();
    expect(cancelled).toEqual(['b1']);
    expect(within(row('Bruno Alves')).getByRole('button', { name: 'Remarcar' })).toBeInTheDocument();
  });

  it('remarca pelo mesmo formulário da agenda e marca a linha como remarcada', async () => {
    // Arrange
    const events = open();

    // Act
    await events.click(within(row('Bruno Alves')).getByRole('button', { name: 'Remarcar' }));
    const dialog = screen.getByRole('dialog', { name: 'Remarcar' });
    await events.click(await within(dialog).findByRole('button', { name: '17:00' }));
    await events.click(within(dialog).getByRole('button', { name: 'Confirmar novo horário' }));

    // Assert
    expect(await within(row('Bruno Alves')).findByText('Remarcado')).toBeInTheDocument();
    expect(moved).toEqual([{ id: 'b2', startsAt: '2026-12-16T20:00:00.000Z' }]);
  });
});
