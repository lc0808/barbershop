import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { renderRoute } from '../../test/render';
import { CUT, server, slotsByDate } from '../../test/server';
import { TimeStep } from './TimeStep';

const PATH = '/agendar/horario';
const URL_BASE = `${PATH}?servicos=${CUT}&profissional=any`;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T11:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('TimeStep', () => {
  it('mostra os dias a partir de hoje e os horários agrupados por período', async () => {
    // Arrange
    slotsByDate.set('2026-12-15', {
      slots: [
        { startsAt: '2026-12-15T12:00:00.000Z', professionalIds: [] },
        { startsAt: '2026-12-15T17:00:00.000Z', professionalIds: [] },
      ],
    });

    // Act
    renderRoute(<TimeStep />, { path: PATH, url: URL_BASE });

    // Assert
    expect(await screen.findByRole('button', { name: /Ter 15\/12/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('button', { name: /\d{2}\/\d{2}/ })).toHaveLength(30);
    expect(await screen.findByRole('heading', { name: 'Manhã' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tarde' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '09:00' })).toHaveAttribute(
      'href',
      `/agendar/dados?servicos=${CUT}&profissional=any&data=2026-12-15&hora=2026-12-15T12%3A00%3A00.000Z`,
    );
  });

  it('trocar de dia busca os horários daquele dia', async () => {
    // Arrange
    const user = userEvent.setup();
    slotsByDate.set('2026-12-16', { slots: [{ startsAt: '2026-12-16T13:30:00.000Z', professionalIds: [] }] });
    renderRoute(<TimeStep />, { path: PATH, url: URL_BASE });

    // Act
    await user.click(await screen.findByRole('button', { name: /Qua 16\/12/ }));

    // Assert
    expect(await screen.findByRole('link', { name: '10:30' })).toBeInTheDocument();
  });

  it('dia sem horário oferece atalho para o próximo dia com horário', async () => {
    // Arrange
    const user = userEvent.setup();
    slotsByDate.set('2026-12-18', { slots: [{ startsAt: '2026-12-18T12:00:00.000Z', professionalIds: [] }] });
    renderRoute(<TimeStep />, { path: PATH, url: URL_BASE });

    expect(await screen.findByText('Sem horários livres neste dia.')).toBeInTheDocument();

    // Act
    await user.click(await screen.findByRole('button', { name: 'Ver Sex 18/12' }));

    // Assert
    expect(await screen.findByRole('link', { name: '09:00' })).toBeInTheDocument();
  });

  it('mostra o aviso de conflito vindo do passo de dados', async () => {
    // Act
    renderRoute(<TimeStep />, {
      path: PATH,
      url: { pathname: PATH, search: URL_BASE.slice(PATH.length), state: { notice: 'SLOT_TAKEN' } },
    });

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('acabou de ser reservado');
  });

  it('mostra erro da API', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/public/slots`, () =>
        HttpResponse.json({ error: { code: 'INTERNAL' } }, { status: 500 }),
      ),
    );

    // Act
    renderRoute(<TimeStep />, { path: PATH, url: URL_BASE });

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo deu errado');
  });

  it('sem profissional escolhido volta ao passo 2', async () => {
    // Act
    renderRoute(<TimeStep />, { path: PATH, url: `${PATH}?servicos=${CUT}` });

    // Assert
    expect(await screen.findByText('outra rota')).toBeInTheDocument();
  });
});
