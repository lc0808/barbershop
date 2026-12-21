import type { AdminWeeklyHoursBody, AdminWeeklyHoursResponse } from '@barbershop/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { ADMIN, booking } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { DIEGO, RAFAEL, server } from '../../test/server';
import { HoursPage } from './HoursPage';

let saved: { id: string; body: AdminWeeklyHoursBody }[];
let conflicts: ReturnType<typeof booking>[];

/** Semana de teste: terça a sábado 09:00–12:00 e 13:00–19:00; domingo e segunda de folga. */
function week(id: string): AdminWeeklyHoursResponse {
  return {
    professionalId: id,
    days: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
      weekday,
      shifts:
        weekday < 2
          ? []
          : [
              { start: '09:00', end: '12:00' },
              { start: '13:00', end: '19:00' },
            ],
    })),
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T11:00:00Z'));
  saved = [];
  conflicts = [];
  server.use(
    http.get(`${API_URL}/admin/professionals/:id/hours`, ({ params }) =>
      HttpResponse.json(week(String(params.id))),
    ),
    http.post(`${API_URL}/admin/professionals/:id/hours/preview`, () => HttpResponse.json({ conflicts })),
    http.put(`${API_URL}/admin/professionals/:id/hours`, async ({ params, request }) => {
      const body = (await request.json()) as AdminWeeklyHoursBody;
      saved.push({ id: String(params.id), body });
      return HttpResponse.json({ professionalId: params.id, days: body.days, conflicts });
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

/** Abre a página de horários e espera a grade do primeiro profissional. */
async function open() {
  const events = userEvent.setup();
  renderRoutes([{ path: '/painel/horarios', element: <HoursPage user={ADMIN} /> }], '/painel/horarios');
  await screen.findByRole('group', { name: 'Terça' });
  return events;
}

/** Linha de um dia da semana. */
function dayGroup(name: string): HTMLElement {
  return screen.getByRole('group', { name });
}

describe('HoursPage', () => {
  it('mostra a semana começando na segunda, com folga marcada e os turnos', async () => {
    // Act
    await open();

    // Assert
    const days = screen.getAllByRole('group').map((group) => group.getAttribute('aria-label'));
    expect(days).toEqual(['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']);
    expect(within(dayGroup('Segunda')).getByRole('checkbox', { name: 'Folga' })).toBeChecked();
    expect(within(dayGroup('Terça')).getByRole('checkbox', { name: 'Folga' })).not.toBeChecked();
    expect(within(dayGroup('Terça')).getByLabelText('Início do turno 2')).toHaveValue('13:00');
  });

  it('troca de profissional e carrega a semana dele', async () => {
    // Arrange
    const events = await open();
    let asked = '';
    server.use(
      http.get(`${API_URL}/admin/professionals/:id/hours`, ({ params }) => {
        asked = String(params.id);
        return HttpResponse.json(week(String(params.id)));
      }),
    );

    // Act
    await events.selectOptions(screen.getByLabelText('Profissional'), DIEGO);

    // Assert
    await screen.findByRole('group', { name: 'Terça' });
    expect(asked).toBe(DIEGO);
  });

  it('edita, tira um turno, copia para os dias escolhidos e salva', async () => {
    // Arrange
    const events = await open();

    // Act
    await events.click(within(dayGroup('Segunda')).getByRole('checkbox', { name: 'Folga' }));
    const monday = dayGroup('Segunda');
    await events.clear(within(monday).getByLabelText('Fim do turno 1'));
    await events.type(within(monday).getByLabelText('Fim do turno 1'), '18:00');
    await events.click(within(dayGroup('Terça')).getByRole('button', { name: 'Remover turno 2' }));
    await events.click(within(monday).getByRole('button', { name: 'Copiar para outros dias' }));
    const copy = screen.getByRole('dialog', { name: 'Copiar horário de Segunda' });
    for (const day of ['Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'])
      await events.click(within(copy).getByRole('checkbox', { name: day }));
    await events.click(within(copy).getByRole('button', { name: 'Copiar para 5 dias' }));
    await events.click(screen.getByRole('button', { name: 'Salvar horários' }));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('Horários salvos.');
    expect(saved[0]?.id).toBe(RAFAEL);
    expect(saved[0]?.body.days.find((day) => day.weekday === 0)?.shifts).toEqual([]);
    for (const weekday of [1, 2, 3, 4, 5, 6])
      expect(saved[0]?.body.days.find((day) => day.weekday === weekday)?.shifts).toEqual([
        { start: '09:00', end: '18:00' },
      ]);
  });

  it('adiciona até 3 turnos por dia', async () => {
    // Arrange
    const events = await open();
    const tuesday = dayGroup('Terça');

    // Act
    await events.click(within(tuesday).getByRole('button', { name: 'Adicionar turno' }));

    // Assert
    expect(within(tuesday).getByLabelText('Início do turno 3')).toBeInTheDocument();
    expect(within(tuesday).queryByRole('button', { name: 'Adicionar turno' })).not.toBeInTheDocument();
  });

  it('aponta turno sobreposto sem chamar a API', async () => {
    // Arrange
    const events = await open();
    const tuesday = dayGroup('Terça');

    // Act
    await events.clear(within(tuesday).getByLabelText('Início do turno 2'));
    await events.type(within(tuesday).getByLabelText('Início do turno 2'), '11:00');
    await events.click(screen.getByRole('button', { name: 'Salvar horários' }));

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('Os turnos de um mesmo dia não podem se sobrepor.');
    expect(saved).toEqual([]);
  });

  it('com agendamentos fora do novo horário mostra a prévia antes de salvar', async () => {
    // Arrange
    conflicts = [booking('b1', RAFAEL, '2026-12-19T20:00:00.000Z', '2026-12-19T20:40:00.000Z')];
    const events = await open();

    // Act
    await events.click(within(dayGroup('Sábado')).getByRole('checkbox', { name: 'Folga' }));
    await events.click(screen.getByRole('button', { name: 'Salvar horários' }));

    // Assert
    const dialog = await screen.findByRole('dialog', { name: '1 agendamento fica fora do horário' });
    expect(within(dialog).getByText(/Sáb, 19\/12 · 17:00–17:40 · Carlos Lima/)).toBeInTheDocument();
    expect(saved).toEqual([]);

    // Act
    await events.click(within(dialog).getByRole('button', { name: 'Salvar mesmo assim' }));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('Horários salvos. 1 agendamento ficou fora');
    const affected = screen.getByRole('region', { name: 'Agendamentos afetados' });
    expect(within(affected).getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
    expect(saved).toHaveLength(1);
  });
});
