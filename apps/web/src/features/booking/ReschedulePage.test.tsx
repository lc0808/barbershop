import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { renderRoute } from '../../test/render';
import { BEARD, CUT, RAFAEL, TOKEN, managed, server, slotsByDate } from '../../test/server';
import { ReschedulePage } from './ReschedulePage';

const PATH = '/agendamento/:token/remarcar';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T11:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ReschedulePage', () => {
  it('busca horários com os mesmos serviços e profissional e remarca após confirmar', async () => {
    // Arrange
    const user = userEvent.setup();
    let slotQuery = '';
    let body: unknown;
    server.use(
      http.get(`${API_URL}/public/slots`, ({ request }) => {
        slotQuery = new URL(request.url).search;
        return HttpResponse.json(
          slotsByDate.get(new URL(request.url).searchParams.get('date') ?? '') ?? { slots: [] },
        );
      }),
      http.post(`${API_URL}/public/bookings/:token/reschedule`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(managed);
      }),
    );
    slotsByDate.set('2026-12-15', {
      slots: [{ startsAt: '2026-12-15T18:00:00.000Z', professionalIds: [RAFAEL] }],
    });
    renderRoute(<ReschedulePage />, { path: PATH, url: `/agendamento/${TOKEN}/remarcar` });

    // Act
    await user.click(await screen.findByRole('button', { name: '15:00' }));
    const summary = screen.getByRole('complementary', { name: 'Resumo' });
    expect(within(summary).getByText('Terça, 15 de dezembro')).toBeInTheDocument();
    await user.click(within(summary).getByRole('button', { name: 'Confirmar novo horário' }));

    // Assert
    expect(await screen.findByText('outra rota')).toBeInTheDocument();
    expect(new URLSearchParams(slotQuery).get('serviceIds')).toBe(`${CUT},${BEARD}`);
    expect(new URLSearchParams(slotQuery).get('professionalId')).toBe(RAFAEL);
    expect(body).toEqual({ startsAt: '2026-12-15T18:00:00.000Z', professionalId: RAFAEL });
  });

  it('horário tomado no meio do caminho mostra o aviso e continua na tela', async () => {
    // Arrange
    const user = userEvent.setup();
    server.use(
      http.post(`${API_URL}/public/bookings/:token/reschedule`, () =>
        HttpResponse.json({ error: { code: 'SLOT_TAKEN' } }, { status: 409 }),
      ),
    );
    slotsByDate.set('2026-12-15', {
      slots: [{ startsAt: '2026-12-15T18:00:00.000Z', professionalIds: [RAFAEL] }],
    });
    renderRoute(<ReschedulePage />, { path: PATH, url: `/agendamento/${TOKEN}/remarcar` });

    // Act
    await user.click(await screen.findByRole('button', { name: '15:00' }));
    await user.click(
      within(screen.getByRole('complementary', { name: 'Resumo' })).getByRole('button', {
        name: 'Confirmar novo horário',
      }),
    );

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('acabou de ser reservado');
  });
});
