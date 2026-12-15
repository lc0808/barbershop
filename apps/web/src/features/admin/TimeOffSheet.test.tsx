import type { StaffUserView } from '@barbershop/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { ADMIN, day, RAFAEL_USER } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { server } from '../../test/server';
import { AgendaPage } from './AgendaPage';

let deleted: string[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T11:00:00Z'));
  deleted = [];
  server.use(
    http.get(`${API_URL}/admin/agenda`, ({ request }) =>
      HttpResponse.json(day(new URL(request.url).searchParams.get('date') ?? '')),
    ),
    http.delete(`${API_URL}/admin/time-off/:id`, ({ params }) => {
      deleted.push(String(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

/** Abre a agenda e toca no bloqueio de almoço do Diego. */
async function openBlock(user: StaffUserView) {
  const events = userEvent.setup();
  renderRoutes([{ path: '/painel', element: <AgendaPage user={user} /> }], '/painel');
  const [block] = await screen.findAllByRole('button', { name: 'Bloqueio: Almoço, 11:00–12:00' });
  if (!block) throw new Error('bloqueio ausente');
  await events.click(block);
  return { events, dialog: screen.getByRole('dialog', { name: 'Bloqueio' }) };
}

describe('bloqueio na agenda', () => {
  it('mostra quem, período e motivo; o admin exclui depois de confirmar', async () => {
    // Arrange
    const { events, dialog } = await openBlock(ADMIN);

    // Assert
    expect(dialog).toHaveTextContent('Diego');
    expect(dialog).toHaveTextContent('Ter, 15/12 · 11:00–12:00');
    expect(dialog).toHaveTextContent('Almoço');

    // Act
    await events.click(within(dialog).getByRole('button', { name: 'Excluir bloqueio' }));
    await events.click(within(dialog).getByRole('button', { name: 'Sim, excluir' }));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('Bloqueio excluído.');
    expect(deleted).toEqual(['t-almoco']);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('profissional vê o bloqueio de outro, mas sem excluir', async () => {
    // Arrange
    const { dialog } = await openBlock(RAFAEL_USER);

    // Assert
    expect(within(dialog).queryByRole('button', { name: 'Excluir bloqueio' })).not.toBeInTheDocument();
  });
});
