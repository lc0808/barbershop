import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_URL } from '../../lib/api';
import { renderRoute } from '../../test/render';
import { TOKEN, managed, server } from '../../test/server';
import { BookingPage } from './BookingPage';

const PATH = '/agendamento/:token';

describe('BookingPage', () => {
  it('logo após marcar mostra "Horário confirmado" com data, detalhes, código e ações', async () => {
    // Act
    renderRoute(<BookingPage />, { path: PATH, url: `/agendamento/${TOKEN}?novo=1` });

    // Assert
    expect(await screen.findByRole('heading', { level: 1, name: 'Horário confirmado' })).toBeInTheDocument();
    expect(screen.getByText('Te esperamos, Ana. Chegue 5 minutos antes.')).toBeInTheDocument();
    expect(screen.getByText('Terça')).toBeInTheDocument();
    expect(screen.getByText('15 de dezembro, 13:15')).toBeInTheDocument();
    expect(screen.getByText('Corte + Barba')).toBeInTheDocument();
    expect(screen.getByText('Rafael')).toBeInTheDocument();
    expect(screen.getByText('Código do agendamento: CF6C')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Adicionar à agenda' })).toHaveAttribute(
      'href',
      `${API_URL}/public/bookings/${TOKEN}/ics`,
    );
    expect(screen.getByRole('link', { name: 'Enviar para o WhatsApp' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^https:\/\/wa\.me\/\?text=.*Barbearia%20Teste/),
    );
    expect(screen.getByRole('link', { name: 'Remarcar' })).toHaveAttribute(
      'href',
      `/agendamento/${TOKEN}/remarcar`,
    );
    expect(screen.getByText(/até terça, 15\/12, às 11:15/)).toBeInTheDocument();
  });

  it('cancela só depois de confirmar', async () => {
    // Arrange
    const user = userEvent.setup();
    let cancelled = 0;
    server.use(
      http.post(`${API_URL}/public/bookings/:token/cancel`, () => {
        cancelled += 1;
        return HttpResponse.json({
          ...managed,
          booking: { ...managed.booking, status: 'cancelled' },
          canChange: false,
        });
      }),
    );
    renderRoute(<BookingPage />, { path: PATH, url: `/agendamento/${TOKEN}` });

    // Act
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(cancelled).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Cancelar horário' }));

    // Assert
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Agendamento cancelado' }),
    ).toBeInTheDocument();
    expect(cancelled).toBe(1);
    expect(screen.queryByRole('link', { name: 'Remarcar' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Agendar outro horário' })).toBeInTheDocument();
  });

  it('fora do prazo esconde as ações e oferece falar com a barbearia', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/public/bookings/:token`, () =>
        HttpResponse.json({ ...managed, canChange: false }),
      ),
    );

    // Act
    renderRoute(<BookingPage />, { path: PATH, url: `/agendamento/${TOKEN}` });

    // Assert
    expect(await screen.findByText(/fale com a barbearia/)).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Falar com a barbearia' })).toHaveAttribute(
      'href',
      'https://wa.me/5511987654321',
    );
    expect(screen.queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Remarcar' })).not.toBeInTheDocument();
  });

  it('link inválido mostra a mensagem de não encontrado', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/public/bookings/:token`, () =>
        HttpResponse.json({ error: { code: 'NOT_FOUND' } }, { status: 404 }),
      ),
    );

    // Act
    renderRoute(<BookingPage />, { path: PATH, url: '/agendamento/errado' });

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('Não encontramos esse agendamento');
  });
});
