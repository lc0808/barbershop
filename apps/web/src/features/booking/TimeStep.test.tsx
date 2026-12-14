import { screen, within } from '@testing-library/react';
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
  it('mostra a semana a partir de hoje com a contagem de horários e os horários por período', async () => {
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
    const days = await screen.findByRole('group', { name: 'Dias' });
    expect(
      await within(days).findByRole('button', { name: 'Terça, 15 de dezembro, 2 horários' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(within(days).getByRole('button', { name: /Domingo, 20 de dezembro, fechado/ })).toBeDisabled();
    expect(within(days).getAllByRole('button')).toHaveLength(7);
    expect(screen.getByRole('heading', { name: 'Dezembro de 2026' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Manhã' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tarde' })).toBeInTheDocument();
  });

  it('escolher um horário marca-o e libera "Continuar" com o horário na URL', async () => {
    // Arrange
    const user = userEvent.setup();
    slotsByDate.set('2026-12-15', { slots: [{ startsAt: '2026-12-15T12:00:00.000Z', professionalIds: [] }] });
    renderRoute(<TimeStep />, { path: PATH, url: URL_BASE });
    const summary = screen.getByRole('complementary', { name: 'Resumo' });
    expect(within(summary).getByRole('button', { name: 'Escolha um horário' })).toBeDisabled();

    // Act
    await user.click(await screen.findByRole('button', { name: '09:00' }));

    // Assert
    expect(screen.getByRole('button', { name: '09:00' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(summary).getByRole('link', { name: 'Continuar' })).toHaveAttribute(
      'href',
      `/agendar/dados?servicos=${CUT}&profissional=any&data=2026-12-15&hora=2026-12-15T12%3A00%3A00.000Z`,
    );
    expect(within(summary).getByText('Terça, 15 de dezembro')).toBeInTheDocument();
  });

  it('com hoje fechado, abre no próximo dia aberto', async () => {
    // Arrange
    vi.setSystemTime(new Date('2026-12-16T11:00:00Z'));

    // Act
    renderRoute(<TimeStep />, { path: PATH, url: URL_BASE });

    // Assert
    expect(await screen.findByRole('button', { name: /Sábado, 19 de dezembro/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('próxima semana mostra os 7 dias seguintes', async () => {
    // Arrange
    const user = userEvent.setup();
    renderRoute(<TimeStep />, { path: PATH, url: URL_BASE });

    // Act
    await user.click(await screen.findByRole('button', { name: 'Próxima semana' }));

    // Assert
    expect(await screen.findByRole('button', { name: /Terça, 22 de dezembro/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Semana anterior' })).toBeEnabled();
  });

  it('dia sem horário oferece atalho para o próximo dia com horário', async () => {
    // Arrange
    const user = userEvent.setup();
    slotsByDate.set('2026-12-19', { slots: [{ startsAt: '2026-12-19T12:00:00.000Z', professionalIds: [] }] });
    renderRoute(<TimeStep />, { path: PATH, url: URL_BASE });
    expect(await screen.findByText('Nenhum horário livre neste dia.')).toBeInTheDocument();

    // Act
    await user.click(await screen.findByRole('button', { name: 'Ver sábado, 19 de dezembro' }));

    // Assert
    expect(await screen.findByRole('button', { name: '09:00' })).toBeInTheDocument();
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
