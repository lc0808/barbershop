import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { renderRoute } from '../../test/render';
import { BEARD, CUT, RAFAEL, business, server, slotsByDate } from '../../test/server';
import { HomePage } from './HomePage';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T15:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('HomePage', () => {
  it('mostra o título, o status de aberto, os serviços e a equipe', async () => {
    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Corte e barba com hora marcada');
    expect(await screen.findByText('Aberto agora, fecha às 19:00')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Agendar Corte' })).toHaveAttribute(
      'href',
      `/agendar/profissional?servicos=${CUT}`,
    );
    expect(screen.getByText('R$ 45')).toBeInTheDocument();
    expect(screen.getByText('Corte e barba')).toBeInTheDocument();
  });

  it('mostra fechado e a próxima abertura fora do horário', async () => {
    // Arrange
    vi.setSystemTime(new Date('2026-12-15T23:00:00Z'));

    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByText('Fechado, abre sábado às 09:00')).toBeInTheDocument();
  });

  it('lista os próximos horários com o profissional, no fuso da barbearia, levando aos dados', async () => {
    // Arrange
    slotsByDate.set('2026-12-15', {
      slots: [
        { startsAt: '2026-12-15T16:15:00.000Z', professionalIds: [RAFAEL] },
        { startsAt: '2026-12-15T16:30:00.000Z', professionalIds: [RAFAEL] },
      ],
    });

    // Act
    renderRoute(<HomePage />);

    // Assert
    const card = await screen.findByRole('region', { name: 'Próximos horários' });
    expect(await within(card).findByRole('link', { name: '13:15, Rafael' })).toHaveAttribute(
      'href',
      `/agendar/dados?servicos=${CUT}&profissional=${RAFAEL}&data=2026-12-15&hora=2026-12-15T16%3A15%3A00.000Z`,
    );
    expect(within(card).getByText('Hoje')).toBeInTheDocument();
  });

  it('trocar o serviço busca os horários dele e procura nos dias seguintes', async () => {
    // Arrange
    const user = userEvent.setup();
    server.use(
      http.get(`${API_URL}/public/slots`, ({ request }) => {
        const url = new URL(request.url);
        const isBeard = url.searchParams.get('serviceIds') === BEARD;
        const date = url.searchParams.get('date');
        return HttpResponse.json(
          isBeard && date === '2026-12-17'
            ? { slots: [{ startsAt: '2026-12-17T12:00:00.000Z', professionalIds: [RAFAEL] }] }
            : { slots: [] },
        );
      }),
    );
    renderRoute(<HomePage />);
    const card = await screen.findByRole('region', { name: 'Próximos horários' });

    // Act
    await user.click(await within(card).findByRole('button', { name: 'Barba' }));

    // Assert
    expect(await within(card).findByRole('link', { name: '09:00, Rafael' })).toBeInTheDocument();
    expect(within(card).getByText('Quinta, 17 de dezembro')).toBeInTheDocument();
  });

  it('avisa quando não há horário nos próximos dias', async () => {
    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByText('Nenhum horário livre nos próximos 7 dias.')).toBeInTheDocument();
  });

  it('mostra endereço, como chegar e WhatsApp, destaca hoje e esconde contatos ausentes', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/public/business`, () =>
        HttpResponse.json({ ...business, contacts: { whatsapp: '+5511987654321', instagram: null } }),
      ),
    );

    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByRole('link', { name: 'Como chegar' })).toHaveAttribute(
      'href',
      expect.stringContaining('Rua%20A%2C%2010'),
    );
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/5511987654321',
    );
    expect(screen.queryByRole('link', { name: 'Instagram' })).not.toBeInTheDocument();
    expect(screen.getByText('Terça (hoje)')).toBeInTheDocument();
    expect(screen.getAllByText('Fechado').length).toBeGreaterThan(0);
  });

  it('mostra uma mensagem quando a API não responde', async () => {
    // Arrange
    server.use(http.get(`${API_URL}/public/services`, () => HttpResponse.error()));

    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão com a barbearia');
  });
});
