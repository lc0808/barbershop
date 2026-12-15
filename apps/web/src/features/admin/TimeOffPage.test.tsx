import type { AdminTimeOffBody, AdminTimeOffItem } from '@barbershop/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { ADMIN, booking, RAFAEL_USER } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { DIEGO, RAFAEL, server } from '../../test/server';
import { TimeOffPage } from './TimeOffPage';

let items: AdminTimeOffItem[];
let created: AdminTimeOffBody[];
let deleted: string[];
let conflicts: ReturnType<typeof booking>[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T11:00:00Z'));
  created = [];
  deleted = [];
  conflicts = [];
  items = [
    {
      id: 't1',
      professionalId: null,
      startsAt: '2026-12-24T03:00:00.000Z',
      endsAt: '2026-12-26T03:00:00.000Z',
      reason: 'Natal',
    },
    {
      id: 't2',
      professionalId: RAFAEL,
      startsAt: '2026-12-16T17:00:00.000Z',
      endsAt: '2026-12-16T19:00:00.000Z',
      reason: null,
    },
  ];
  server.use(
    http.get(`${API_URL}/admin/time-off`, () => HttpResponse.json({ timeOff: items })),
    http.post(`${API_URL}/admin/time-off/preview`, () =>
      HttpResponse.json({
        startsAt: '2026-12-16T03:00:00.000Z',
        endsAt: '2026-12-17T03:00:00.000Z',
        conflicts,
      }),
    ),
    http.post(`${API_URL}/admin/time-off`, async ({ request }) => {
      const body = (await request.json()) as AdminTimeOffBody;
      created.push(body);
      return HttpResponse.json(
        {
          timeOff: {
            id: 't9',
            professionalId: body.professionalId,
            startsAt: '2026-12-16T03:00:00.000Z',
            endsAt: '2026-12-17T03:00:00.000Z',
            reason: null,
          },
          conflicts,
        },
        { status: 201 },
      );
    }),
    http.delete(`${API_URL}/admin/time-off/:id`, ({ params }) => {
      deleted.push(String(params.id));
      items = items.filter((item) => item.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

/** Item da lista de bloqueios pela posição. */
function row(index: number): HTMLElement {
  const item = within(screen.getByRole('list', { name: 'Próximos bloqueios' })).getAllByRole('listitem')[
    index
  ];
  if (!item) throw new Error(`bloqueio ${index} ausente`);
  return item;
}

/** Abre a página de folgas como o usuário dado. */
async function open(user = ADMIN) {
  const events = userEvent.setup();
  renderRoutes([{ path: '/painel/folgas', element: <TimeOffPage user={user} /> }], '/painel/folgas');
  await screen.findByRole('list', { name: 'Próximos bloqueios' });
  return events;
}

describe('TimeOffPage', () => {
  it('lista os bloqueios com quem, período legível e motivo', async () => {
    // Act
    await open();

    // Assert
    const rows = within(screen.getByRole('list', { name: 'Próximos bloqueios' })).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Toda a barbearia');
    expect(rows[0]).toHaveTextContent('Qui, 24/12 a sex, 25/12 · dia todo');
    expect(rows[0]).toHaveTextContent('Natal');
    expect(rows[1]).toHaveTextContent('Rafael');
    expect(rows[1]).toHaveTextContent('Qua, 16/12 · 14:00–16:00');
  });

  it('sem bloqueios mostra o aviso', async () => {
    // Arrange
    items = [];

    // Act
    renderRoutes([{ path: '/painel/folgas', element: <TimeOffPage user={ADMIN} /> }], '/painel/folgas');

    // Assert
    expect(await screen.findByText('Nenhuma folga ou bloqueio marcado.')).toBeInTheDocument();
  });

  it('cria folga de dia inteiro sem conflitos direto', async () => {
    // Arrange
    const events = await open();

    // Act
    await events.click(screen.getByRole('button', { name: 'Nova folga' }));
    const dialog = screen.getByRole('dialog', { name: 'Nova folga' });
    await events.selectOptions(within(dialog).getByLabelText('Para quem'), DIEGO);
    await events.clear(within(dialog).getByLabelText('De'));
    await events.type(within(dialog).getByLabelText('De'), '2026-12-16');
    await events.clear(within(dialog).getByLabelText('Até'));
    await events.type(within(dialog).getByLabelText('Até'), '2026-12-16');
    await events.type(within(dialog).getByLabelText('Motivo (opcional)'), 'Folga');
    await events.click(within(dialog).getByRole('button', { name: 'Salvar' }));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('Bloqueio criado.');
    expect(created).toEqual([
      {
        professionalId: DIEGO,
        period: { kind: 'days', from: '2026-12-16', to: '2026-12-16' },
        reason: 'Folga',
      },
    ]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('trecho de horas com agendamentos dentro mostra a prévia antes de salvar', async () => {
    // Arrange
    conflicts = [booking('b1', RAFAEL, '2026-12-16T17:30:00.000Z', '2026-12-16T18:10:00.000Z')];
    const events = await open();

    // Act
    await events.click(screen.getByRole('button', { name: 'Nova folga' }));
    const dialog = screen.getByRole('dialog', { name: 'Nova folga' });
    await events.selectOptions(within(dialog).getByLabelText('Para quem'), RAFAEL);
    await events.click(within(dialog).getByRole('radio', { name: 'Algumas horas' }));
    await events.clear(within(dialog).getByLabelText('Dia'));
    await events.type(within(dialog).getByLabelText('Dia'), '2026-12-16');
    await events.clear(within(dialog).getByLabelText('Das'));
    await events.type(within(dialog).getByLabelText('Das'), '14:00');
    await events.clear(within(dialog).getByLabelText('Às'));
    await events.type(within(dialog).getByLabelText('Às'), '16:00');
    await events.click(within(dialog).getByRole('button', { name: 'Salvar' }));

    // Assert
    expect(await within(dialog).findByText('1 agendamento fica dentro do bloqueio')).toBeInTheDocument();
    expect(within(dialog).getByText(/14:30–15:10 · Carlos Lima/)).toBeInTheDocument();
    expect(created).toEqual([]);

    // Act
    await events.click(within(dialog).getByRole('button', { name: 'Bloquear mesmo assim' }));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Bloqueio criado. 1 agendamento ficou dentro',
    );
    const affected = screen.getByRole('region', { name: 'Agendamentos afetados' });
    expect(within(affected).getByRole('button', { name: 'Remarcar' })).toBeInTheDocument();
    expect(affected).toHaveTextContent('Carlos Lima');
    expect(created[0]).toEqual({
      professionalId: RAFAEL,
      period: { kind: 'hours', date: '2026-12-16', start: '14:00', end: '16:00' },
    });
  });

  it('recusa intervalo invertido sem chamar a API', async () => {
    // Arrange
    const events = await open();

    // Act
    await events.click(screen.getByRole('button', { name: 'Nova folga' }));
    const dialog = screen.getByRole('dialog', { name: 'Nova folga' });
    await events.clear(within(dialog).getByLabelText('De'));
    await events.type(within(dialog).getByLabelText('De'), '2026-12-20');
    await events.clear(within(dialog).getByLabelText('Até'));
    await events.type(within(dialog).getByLabelText('Até'), '2026-12-18');
    await events.click(within(dialog).getByRole('button', { name: 'Salvar' }));

    // Assert
    expect(within(dialog).getByRole('alert')).toHaveTextContent('O fim precisa ser depois do início.');
    expect(created).toEqual([]);
  });

  it('avisa quando o trecho de horas de hoje já passou, sem chamar a API', async () => {
    // Arrange
    const events = await open();

    // Act
    await events.click(screen.getByRole('button', { name: 'Nova folga' }));
    const dialog = screen.getByRole('dialog', { name: 'Nova folga' });
    await events.click(within(dialog).getByRole('radio', { name: 'Algumas horas' }));
    await events.clear(within(dialog).getByLabelText('Das'));
    await events.type(within(dialog).getByLabelText('Das'), '06:00');
    await events.clear(within(dialog).getByLabelText('Às'));
    await events.type(within(dialog).getByLabelText('Às'), '07:30');
    await events.click(within(dialog).getByRole('button', { name: 'Salvar' }));

    // Assert
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Esse horário já passou.');
    expect(created).toEqual([]);
  });

  it('profissional cria só para si, sem escolher quem', async () => {
    // Arrange
    const events = await open(RAFAEL_USER);

    // Act
    await events.click(screen.getByRole('button', { name: 'Nova folga' }));
    const dialog = screen.getByRole('dialog', { name: 'Nova folga' });
    await events.click(within(dialog).getByRole('button', { name: 'Salvar' }));

    // Assert
    expect(within(dialog).queryByLabelText('Para quem')).not.toBeInTheDocument();
    await screen.findByRole('status');
    expect(created[0]?.professionalId).toBe(RAFAEL);
  });

  it('exclui depois de confirmar; profissional não vê excluir no bloqueio da barbearia', async () => {
    // Arrange
    const events = await open(RAFAEL_USER);
    expect(within(row(0)).queryByRole('button', { name: /Excluir/ })).not.toBeInTheDocument();

    // Act
    await events.click(within(row(1)).getByRole('button', { name: 'Excluir bloqueio' }));
    await events.click(within(row(1)).getByRole('button', { name: 'Sim, excluir' }));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('Bloqueio excluído.');
    expect(deleted).toEqual(['t2']);
  });
});
