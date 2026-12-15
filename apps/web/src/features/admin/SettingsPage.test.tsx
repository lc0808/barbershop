import type { AdminSettingsBody, AdminSettingsResponse } from '@barbershop/contracts';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../../lib/api';
import { ADMIN } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { server } from '../../test/server';
import { SettingsPage } from './SettingsPage';

let saved: AdminSettingsBody[];
let current: AdminSettingsResponse;

beforeEach(() => {
  saved = [];
  current = {
    name: 'Barbearia Demo',
    timeZone: 'America/Sao_Paulo',
    whatsapp: '+5511987654321',
    instagram: 'barbearia.demo',
    addressLine: 'Rua das Flores, 100',
    city: 'São Paulo',
    addressReference: null,
    parking: null,
    latitude: -23.55,
    longitude: -46.63,
    paymentMethods: ['pix'],
    amenities: ['wifi'],
    lateToleranceMin: 10,
    googleRating: null,
    googleReviewCount: null,
    googleReviewsUrl: null,
    slotStepMin: 15,
    leadTimeMin: 60,
    horizonDays: 30,
    bufferMin: 0,
    maxActiveBookingsPerPhone: 2,
    changeCutoffMin: 120,
  };
  server.use(
    http.get(`${API_URL}/admin/settings`, () => HttpResponse.json(current)),
    http.put(`${API_URL}/admin/settings`, async ({ request }) => {
      const body = (await request.json()) as AdminSettingsBody;
      saved.push(body);
      if (body.whatsapp?.startsWith('(11) 3333'))
        return HttpResponse.json({ error: { code: 'INVALID_PHONE' } }, { status: 400 });
      return HttpResponse.json({ ...current, ...body });
    }),
  );
});

/** Abre a tela de configurações como admin. */
function renderPage() {
  return renderRoutes(
    [{ path: '/painel/configuracoes', element: <SettingsPage user={ADMIN} /> }],
    '/painel/configuracoes',
  );
}

describe('tela de configurações', () => {
  it('carrega os dados, mostra o fuso só para leitura e explica cada regra', async () => {
    // Act
    renderPage();

    // Assert
    expect(await screen.findByLabelText('Nome da barbearia')).toHaveValue('Barbearia Demo');
    expect(screen.getByLabelText('WhatsApp')).toHaveValue('(11) 98765-4321');
    expect(screen.getByText('America/Sao_Paulo')).toBeInTheDocument();
    expect(screen.getByLabelText('Antecedência mínima (min)')).toHaveAccessibleDescription(
      'Quanto tempo antes o cliente ainda consegue marcar. Ex.: 60 = não aceita horário que começa em menos de 1 hora.',
    );
    expect(screen.getByRole('checkbox', { name: 'Pix' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Dinheiro' })).not.toBeChecked();
  });

  it('salva tudo de uma vez, com números e listas no formato da API', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    const name = await screen.findByLabelText('Nome da barbearia');

    // Act
    await user.clear(name);
    await user.type(name, 'Barbearia Nova');
    await user.selectOptions(screen.getByLabelText('Intervalo da grade de horários'), '30');
    await user.click(screen.getByRole('checkbox', { name: 'Dinheiro' }));
    await user.clear(screen.getByLabelText('Referência (opcional)'));
    await user.type(screen.getByLabelText('Referência (opcional)'), 'Ao lado da padaria');
    await user.click(screen.getByRole('button', { name: 'Salvar configurações' }));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('Configurações salvas.');
    expect(saved[0]).toEqual({
      name: 'Barbearia Nova',
      whatsapp: '(11) 98765-4321',
      instagram: 'barbearia.demo',
      addressLine: 'Rua das Flores, 100',
      city: 'São Paulo',
      addressReference: 'Ao lado da padaria',
      parking: null,
      latitude: -23.55,
      longitude: -46.63,
      paymentMethods: ['pix', 'cash'],
      amenities: ['wifi'],
      lateToleranceMin: 10,
      googleRating: null,
      googleReviewCount: null,
      googleReviewsUrl: null,
      slotStepMin: 30,
      leadTimeMin: 60,
      horizonDays: 30,
      bufferMin: 0,
      maxActiveBookingsPerPhone: 2,
      changeCutoffMin: 120,
    });
  });

  it('confere no aparelho os pares do mapa e da nota do Google', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    await screen.findByLabelText('Nome da barbearia');

    // Act
    await user.clear(screen.getByLabelText('Longitude (opcional)'));
    await user.click(screen.getByRole('button', { name: 'Salvar configurações' }));

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Preencha latitude e longitude juntas, ou deixe as duas em branco.',
    );
    expect(saved).toEqual([]);
  });

  it('mostra o erro da API', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    const phone = await screen.findByLabelText('WhatsApp');

    // Act
    await user.clear(phone);
    await user.type(phone, '1133334444');
    await user.click(screen.getByRole('button', { name: 'Salvar configurações' }));

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('Informe um celular com DDD');
  });
});
