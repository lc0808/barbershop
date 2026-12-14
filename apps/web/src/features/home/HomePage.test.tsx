import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { renderRoute } from '../../test/render';
import { CUT, business, server, slotsByDate } from '../../test/server';
import { HomePage } from './HomePage';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T15:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('HomePage', () => {
  it('mostra o título, o status de aberto e os dados do catálogo', async () => {
    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Senta\.\s*Corta\.\s*Sai novo\./);
    expect(await screen.findByText('Aberto agora · fecha 19:00')).toBeInTheDocument();
    const table = await screen.findByRole('list', { name: 'Tabela de serviços' });
    expect(within(table).getByText('Corte')).toBeInTheDocument();
    expect(within(table).getByText('R$ 45')).toBeInTheDocument();
    expect(within(table).getByText('40 min')).toBeInTheDocument();
    expect(await screen.findByText('Rafael')).toBeInTheDocument();
    expect(screen.getByText('Cadeira 02')).toBeInTheDocument();
  });

  it('mostra fechado e a próxima abertura fora do horário', async () => {
    // Arrange
    vi.setSystemTime(new Date('2026-12-15T23:00:00Z'));

    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByText('Fechado · abre Sáb 09:00')).toBeInTheDocument();
  });

  it('lista os próximos horários no fuso da barbearia, com atalho para os dados', async () => {
    // Arrange
    slotsByDate.set('2026-12-15', {
      slots: [
        { startsAt: '2026-12-15T16:15:00.000Z', professionalIds: ['p1'] },
        { startsAt: '2026-12-15T16:30:00.000Z', professionalIds: ['p1'] },
      ],
    });

    // Act
    renderRoute(<HomePage />);

    // Assert
    const link = await screen.findByRole('link', { name: /13:15/ });
    expect(link).toHaveAttribute(
      'href',
      `/agendar/dados?servicos=${CUT}&profissional=any&data=2026-12-15&hora=2026-12-15T16%3A15%3A00.000Z`,
    );
    expect(screen.getByRole('link', { name: /13:30/ })).toBeInTheDocument();
  });

  it('procura nos dias seguintes quando hoje não tem horário', async () => {
    // Arrange
    slotsByDate.set('2026-12-17', {
      slots: [{ startsAt: '2026-12-17T12:00:00.000Z', professionalIds: ['p1'] }],
    });

    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByText('Próximos horários · Qui 17/12')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /09:00/ })).toBeInTheDocument();
  });

  it('avisa quando não há horário nos próximos dias', async () => {
    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByText('Sem horários livres nos próximos 7 dias.')).toBeInTheDocument();
  });

  it('mostra endereço e WhatsApp e esconde contatos ausentes', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/public/business`, () =>
        HttpResponse.json({ ...business, contacts: { whatsapp: '+5511987654321', instagram: null } }),
      ),
    );

    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByText(/Rua A, 10/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /WhatsApp/ })).toHaveAttribute(
      'href',
      'https://wa.me/5511987654321',
    );
    expect(screen.queryByRole('link', { name: /Instagram/ })).not.toBeInTheDocument();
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
