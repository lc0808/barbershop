import type { AdminSettingsBody, AdminSettingsResponse } from '@barbershop/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { ADMIN } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { server } from '../../test/server';
import { SettingsPage } from './SettingsPage';

vi.mock('../../lib/imageFile', () => ({
  loadImage: vi.fn(async () => ({ width: 1600, height: 900, url: 'blob:foto', source: {} })),
  renderCrop: vi.fn(async () => new Blob(['jpg'], { type: 'image/jpeg' })),
  releaseImage: vi.fn(),
}));

const IMAGE_ID = 'c'.repeat(64);

let saved: AdminSettingsBody[];
let current: AdminSettingsResponse;
let siteImages: unknown[];

beforeEach(() => {
  saved = [];
  siteImages = [];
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
    http.post(`${API_URL}/admin/images`, () =>
      HttpResponse.json(
        {
          image: {
            id: IMAGE_ID,
            url: `/api/public/images/${IMAGE_ID}.webp`,
            width: 1600,
            height: 900,
            sizeBytes: 1,
          },
        },
        { status: 201 },
      ),
    ),
    http.put(`${API_URL}/admin/settings/images`, async ({ request }) => {
      siteImages.push(await request.json());
      return HttpResponse.json({
        images: { hero: `/api/public/images/${IMAGE_ID}.webp`, services: null, place: null },
      });
    }),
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

  it('troca a foto do topo do site e grava só ela', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    const section = await screen.findByRole('region', { name: 'Fotos do site' });
    const hero = within(section).getByRole('group', { name: 'Foto do topo' });

    // Act
    await user.upload(
      within(hero).getByLabelText(/foto/),
      new File(['jpg'], 'f.jpg', { type: 'image/jpeg' }),
    );
    await user.click(await within(hero).findByRole('button', { name: 'Usar esta foto' }));

    // Assert
    expect(await within(hero).findByRole('status')).toHaveTextContent('Foto enviada.');
    expect(siteImages).toEqual([{ hero: IMAGE_ID, services: null, place: null }]);
  });
});
