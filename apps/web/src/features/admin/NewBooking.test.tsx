import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { ADMIN, booking, day, RAFAEL_USER } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { BEARD, CUT, DIEGO, RAFAEL, server } from '../../test/server';
import { AgendaPage } from './AgendaPage';

const DATE = '2026-12-15';
let slotQueries: URLSearchParams[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T11:00:00Z'));
  slotQueries = [];
  server.use(
    http.get(`${API_URL}/admin/agenda`, ({ request }) =>
      HttpResponse.json(day(new URL(request.url).searchParams.get('date') ?? DATE)),
    ),
    http.get(`${API_URL}/admin/customers/lookup`, ({ request }) =>
      HttpResponse.json({
        customer:
          new URL(request.url).searchParams.get('phone') === '(11) 91234-5678'
            ? { name: 'Bruno Alves' }
            : null,
      }),
    ),
    http.get(`${API_URL}/admin/slots`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      slotQueries.push(params);
      return HttpResponse.json({
        slots: [
          {
            startsAt: `${params.get('date')}T13:00:00.000Z`,
            professionalIds: [params.get('professionalId')],
          },
          {
            startsAt: `${params.get('date')}T13:30:00.000Z`,
            professionalIds: [params.get('professionalId')],
          },
        ],
      });
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

/** Abre a agenda e o formulário de novo agendamento. */
async function openForm(user = ADMIN) {
  const events = userEvent.setup();
  renderRoutes([{ path: '/painel', element: <AgendaPage user={user} /> }], '/painel');
  await screen.findByRole('region', { name: 'Agenda em lista' });
  await events.click(screen.getByRole('button', { name: 'Novo agendamento' }));
  return { events, dialog: await screen.findByRole('dialog', { name: 'Novo agendamento' }) };
}

describe('novo agendamento pelo painel', () => {
  it('escolhe serviço, profissional e horário livre e cria com nome e WhatsApp', async () => {
    // Arrange
    let body: unknown;
    server.use(
      http.post(`${API_URL}/admin/bookings`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          { booking: booking('b9', RAFAEL, `${DATE}T13:00:00.000Z`, `${DATE}T13:40:00.000Z`) },
          { status: 201 },
        );
      }),
    );
    const { events, dialog } = await openForm();

    // Act
    await events.click(within(dialog).getByRole('checkbox', { name: /Corte/ }));
    await events.selectOptions(within(dialog).getByLabelText('Profissional'), RAFAEL);
    await events.click(await within(dialog).findByRole('button', { name: '10:00' }));
    await events.click(within(dialog).getByLabelText('Nome do cliente'));
    await events.paste('Ana Souza');
    await events.type(within(dialog).getByLabelText('WhatsApp'), '11987654321');
    await events.click(within(dialog).getByLabelText('Observação (opcional)'));
    await events.paste('Primeira vez');
    await events.click(within(dialog).getByRole('button', { name: 'Agendar' }));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('Agendamento criado.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(body).toEqual({
      serviceIds: [CUT],
      professionalId: RAFAEL,
      startsAt: `${DATE}T13:00:00.000Z`,
      customer: { name: 'Ana Souza', phone: '(11) 98765-4321' },
      notes: 'Primeira vez',
    });
    const last = slotQueries.at(-1);
    expect(last?.get('serviceIds')).toBe(CUT);
    expect(last?.get('date')).toBe(DATE);
  });

  it('WhatsApp já cadastrado preenche o nome vazio e avisa', async () => {
    // Arrange
    const { events, dialog } = await openForm();

    // Act
    await events.type(within(dialog).getByLabelText('WhatsApp'), '11912345678');

    // Assert
    expect(await within(dialog).findByText('Cliente cadastrado como Bruno Alves.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Nome do cliente')).toHaveValue('Bruno Alves');
  });

  it('nome diferente do cadastrado avisa que vai trocar e oferece o nome cadastrado', async () => {
    // Arrange
    const { events, dialog } = await openForm();
    await events.click(within(dialog).getByLabelText('Nome do cliente'));
    await events.paste('Bruno');

    // Act
    await events.type(within(dialog).getByLabelText('WhatsApp'), '11912345678');

    // Assert
    expect(
      await within(dialog).findByText(
        'Este WhatsApp está cadastrado como Bruno Alves. Agendar com outro nome troca o nome do cliente.',
      ),
    ).toBeInTheDocument();

    // Act
    await events.click(within(dialog).getByRole('button', { name: 'Usar Bruno Alves' }));

    // Assert
    expect(within(dialog).getByLabelText('Nome do cliente')).toHaveValue('Bruno Alves');
    expect(within(dialog).queryByText(/troca o nome do cliente/)).not.toBeInTheDocument();
  });

  it('mostra só os profissionais que fazem os serviços escolhidos', async () => {
    // Arrange
    const { events, dialog } = await openForm();

    // Act
    await events.click(within(dialog).getByRole('checkbox', { name: /Barba/ }));

    // Assert
    const options = within(within(dialog).getByLabelText('Profissional')).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Escolha', 'Rafael']);
    expect(options.some((option) => option.getAttribute('value') === DIEGO)).toBe(false);
  });

  it('aponta o que falta antes de chamar a API', async () => {
    // Arrange
    let called = false;
    server.use(
      http.post(`${API_URL}/admin/bookings`, () => {
        called = true;
        return HttpResponse.json({});
      }),
    );
    const { events, dialog } = await openForm();

    // Act
    await events.click(within(dialog).getByRole('button', { name: 'Agendar' }));

    // Assert
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Escolha o serviço, o profissional e o horário.',
    );
    expect(called).toBe(false);
  });

  it('horário ocupado no meio do caminho avisa e atualiza os horários', async () => {
    // Arrange
    server.use(
      http.post(`${API_URL}/admin/bookings`, () =>
        HttpResponse.json({ error: { code: 'SLOT_TAKEN' } }, { status: 409 }),
      ),
    );
    const { events, dialog } = await openForm();
    await events.click(within(dialog).getByRole('checkbox', { name: /Corte/ }));
    await events.selectOptions(within(dialog).getByLabelText('Profissional'), DIEGO);
    await events.click(await within(dialog).findByRole('button', { name: '10:00' }));
    await events.type(within(dialog).getByLabelText('Nome do cliente'), 'Ana Souza');
    await events.type(within(dialog).getByLabelText('WhatsApp'), '11987654321');
    const before = slotQueries.length;

    // Act
    await events.click(within(dialog).getByRole('button', { name: 'Agendar' }));

    // Assert
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('acabou de ser reservado');
    expect(slotQueries.length).toBeGreaterThan(before);
  });

  it('o profissional agenda só para si, sem escolher profissional', async () => {
    // Arrange
    const { events, dialog } = await openForm(RAFAEL_USER);

    // Act
    await events.click(within(dialog).getByRole('checkbox', { name: /Barba/ }));
    await within(dialog).findByRole('button', { name: '10:00' });

    // Assert
    expect(within(dialog).queryByLabelText('Profissional')).not.toBeInTheDocument();
    expect(slotQueries.at(-1)?.get('professionalId')).toBe(RAFAEL);
    expect(slotQueries.at(-1)?.get('serviceIds')).toBe(BEARD);
  });
});

describe('remarcar pelo painel', () => {
  it('escolhe outro horário ignorando o próprio agendamento e remarca', async () => {
    // Arrange
    let body: unknown;
    server.use(
      http.post(`${API_URL}/admin/bookings/:id/reschedule`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          booking: booking('b1', RAFAEL, `${DATE}T13:30:00.000Z`, `${DATE}T14:10:00.000Z`),
        });
      }),
    );
    const events = userEvent.setup();
    renderRoutes([{ path: '/painel', element: <AgendaPage user={ADMIN} /> }], '/painel');
    const list = await screen.findByRole('region', { name: 'Agenda em lista' });
    await events.click(within(list).getByRole('button', { name: /Carlos Lima/ }));
    await events.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remarcar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remarcar' });

    // Act
    await events.click(await within(dialog).findByRole('button', { name: '10:30' }));
    await events.click(within(dialog).getByRole('button', { name: 'Confirmar novo horário' }));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('Agendamento remarcado.');
    expect(body).toEqual({ startsAt: `${DATE}T13:30:00.000Z`, professionalId: RAFAEL });
    expect(slotQueries.at(-1)?.get('excludeBookingId')).toBe('b1');
    expect(slotQueries.at(-1)?.get('serviceIds')).toBe('s1');
  });
});
