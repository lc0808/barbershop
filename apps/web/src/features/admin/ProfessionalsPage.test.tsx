import type { AdminProfessionalBody, AdminProfessionalView } from '@barbershop/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { ADMIN, booking } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { DIEGO, RAFAEL, server } from '../../test/server';
import { ProfessionalsPage } from './ProfessionalsPage';

vi.mock('../../lib/imageFile', () => ({
  loadImage: vi.fn(async () => ({ width: 1000, height: 1000, url: 'blob:foto', source: {} })),
  renderCrop: vi.fn(async () => new Blob(['jpg'], { type: 'image/jpeg' })),
  releaseImage: vi.fn(),
}));

const IMAGE_ID = 'b'.repeat(64);

const CAIO = 'a0000000-0000-4000-8000-000000000009';

let people: AdminProfessionalView[];
let created: AdminProfessionalBody[];
let updated: { id: string; body: AdminProfessionalBody & { active: boolean } }[];
let orders: string[][];
let previews: string[];
let conflicts: ReturnType<typeof booking>[];
let photos: { id: string; imageId: string | null }[];

/** Profissional de exemplo para a lista. */
function person(
  extra: Partial<AdminProfessionalView> & Pick<AdminProfessionalView, 'id' | 'name'>,
): AdminProfessionalView {
  return {
    photoUrl: null,
    specialty: null,
    careerStartYear: null,
    instagram: null,
    active: true,
    sortOrder: 0,
    serviceIds: ['s1'],
    hasHours: true,
    access: null,
    ...extra,
  };
}

beforeEach(() => {
  created = [];
  updated = [];
  orders = [];
  previews = [];
  conflicts = [];
  photos = [];
  people = [
    person({
      id: RAFAEL,
      name: 'Rafael',
      specialty: 'Degradê',
      serviceIds: ['s1', 's2'],
      access: { userId: 'u1', email: 'rafael@demo.local', active: true },
    }),
    person({ id: DIEGO, name: 'Diego' }),
    person({ id: CAIO, name: 'Caio', hasHours: false, serviceIds: [] }),
  ];
  server.use(
    http.get(`${API_URL}/admin/professionals`, () => HttpResponse.json({ professionals: people })),
    http.get(`${API_URL}/admin/services`, () =>
      HttpResponse.json({
        services: [
          { id: 's1', name: 'Corte', active: true, comboOf: [] },
          { id: 's2', name: 'Barba', active: true, comboOf: [] },
          { id: 's3', name: 'Antigo', active: false, comboOf: [] },
        ],
      }),
    ),
    http.post(`${API_URL}/admin/professionals`, async ({ request }) => {
      const body = (await request.json()) as AdminProfessionalBody;
      created.push(body);
      return HttpResponse.json(
        { professional: person({ id: 'novo', name: body.name, hasHours: false }) },
        { status: 201 },
      );
    }),
    http.post(`${API_URL}/admin/images`, () =>
      HttpResponse.json(
        {
          image: {
            id: IMAGE_ID,
            url: `/api/public/images/${IMAGE_ID}.webp`,
            width: 1000,
            height: 1000,
            sizeBytes: 1,
          },
        },
        { status: 201 },
      ),
    ),
    http.put(`${API_URL}/admin/professionals/:id/photo`, async ({ request, params }) => {
      const { imageId } = (await request.json()) as { imageId: string | null };
      photos.push({ id: String(params.id), imageId });
      return HttpResponse.json({ professional: person({ id: String(params.id), name: 'Rafael' }) });
    }),
    http.put(`${API_URL}/admin/professionals/order`, async ({ request }) => {
      orders.push(((await request.json()) as { ids: string[] }).ids);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(`${API_URL}/admin/professionals/:id/deactivate/preview`, ({ params }) => {
      previews.push(String(params.id));
      return HttpResponse.json({ conflicts });
    }),
    http.put(`${API_URL}/admin/professionals/:id`, async ({ request, params }) => {
      const body = (await request.json()) as AdminProfessionalBody & { active: boolean };
      updated.push({ id: String(params.id), body });
      return HttpResponse.json({
        professional: person({ id: String(params.id), name: body.name, active: body.active }),
        conflicts,
      });
    }),
  );
});

/** Abre a tela de profissionais como admin. */
function renderPage() {
  return renderRoutes(
    [{ path: '/painel/profissionais', element: <ProfessionalsPage user={ADMIN} /> }],
    '/painel/profissionais',
  );
}

describe('tela de profissionais', () => {
  it('lista com especialidade, serviços, acesso e alerta de quem está sem horários', async () => {
    // Act
    renderPage();

    // Assert
    const rafael = await screen.findByRole('listitem', { name: 'Rafael' });
    expect(rafael).toHaveTextContent('Degradê');
    expect(rafael).toHaveTextContent('Corte, Barba');
    expect(rafael).toHaveTextContent('Acesso: rafael@demo.local');
    expect(screen.getByRole('listitem', { name: 'Diego' })).toHaveTextContent('Sem acesso ao painel');
    const caio = screen.getByRole('listitem', { name: 'Caio' });
    expect(caio).toHaveTextContent('Sem horários: não aparece para agendamento');
    expect(within(caio).getByRole('link', { name: 'Definir horários' })).toHaveAttribute(
      'href',
      '/painel/horarios',
    );
  });

  it('cria um profissional (tira o @ do Instagram) e avisa para definir os horários', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Novo profissional' }));
    const dialog = screen.getByRole('dialog', { name: 'Novo profissional' });

    // Act
    await user.type(within(dialog).getByLabelText('Nome'), 'Bruna');
    await user.type(within(dialog).getByLabelText('Especialidade (opcional)'), 'Tranças');
    await user.type(within(dialog).getByLabelText('Começou a atender em (ano, opcional)'), '2018');
    await user.type(within(dialog).getByLabelText('Instagram (opcional)'), '@bruna.trancas');
    await user.click(within(dialog).getByRole('checkbox', { name: 'Barba' }));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar profissional' }));

    // Assert
    expect(created).toEqual([
      {
        name: 'Bruna',
        specialty: 'Tranças',
        careerStartYear: 2018,
        instagram: 'bruna.trancas',
        serviceIds: ['s2'],
      },
    ]);
    const notice = await screen.findByRole('status');
    expect(notice).toHaveTextContent(
      'Cadastro de Bruna feito. Defina os horários para aparecer no agendamento.',
    );
    expect(within(notice).getByRole('link', { name: 'Definir horários' })).toHaveAttribute(
      'href',
      '/painel/horarios',
    );
  });

  it('só oferece serviços ativos', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Novo profissional' }));

    // Assert
    const group = within(screen.getByRole('dialog')).getByRole('group', { name: 'Serviços que faz' });
    expect(within(group).getAllByRole('checkbox')).toHaveLength(2);
  });

  it('desativar com agendamentos mostra a prévia e, confirmado, a lista de afetados', async () => {
    // Arrange
    const user = userEvent.setup();
    conflicts = [booking('b1', RAFAEL, '2026-12-16T13:00:00.000Z', '2026-12-16T13:30:00.000Z')];
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Editar Rafael' }));
    const dialog = screen.getByRole('dialog', { name: 'Editar profissional' });

    // Act
    await user.click(within(dialog).getByRole('checkbox', { name: 'Ativo (aparece no site e na agenda)' }));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar profissional' }));
    expect(
      await within(dialog).findByText(
        '1 agendamento futuro fica sem profissional. Nada é cancelado: depois de salvar, remarque ou cancele cada um.',
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/O acesso de Rafael ao painel também será desativado/),
    ).toBeInTheDocument();
    expect(updated).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Desativar mesmo assim' }));

    // Assert
    expect(previews).toEqual([RAFAEL]);
    expect(updated[0]?.body).toMatchObject({ name: 'Rafael', active: false, serviceIds: ['s1', 's2'] });
    expect(await screen.findByRole('region', { name: 'Agendamentos afetados' })).toHaveTextContent(
      'Carlos Lima',
    );
  });

  it('desativar sem agendamentos salva direto', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Editar Diego' }));
    const dialog = screen.getByRole('dialog', { name: 'Editar profissional' });

    // Act
    await user.click(within(dialog).getByRole('checkbox', { name: 'Ativo (aparece no site e na agenda)' }));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar profissional' }));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('Profissional salvo.');
    expect(updated[0]?.body.active).toBe(false);
  });

  it('desce um profissional e grava a ordem', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();

    // Act
    await user.click(await screen.findByRole('button', { name: 'Descer Rafael' }));

    // Assert
    expect(orders).toEqual([[DIEGO, RAFAEL, CAIO]]);
  });

  it('na edição envia a foto na hora e permite remover', async () => {
    // Arrange
    const user = userEvent.setup();
    people = [{ ...(people[0] as AdminProfessionalView), photoUrl: '/demo/rafael.jpg' }, ...people.slice(1)];
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Editar Rafael' }));
    const dialog = screen.getByRole('dialog', { name: 'Editar profissional' });

    // Act
    expect(within(dialog).getByRole('img', { name: 'Foto atual' })).toHaveAttribute(
      'src',
      '/demo/rafael.jpg',
    );
    await user.upload(
      within(dialog).getByLabelText('Trocar foto'),
      new File(['jpg'], 'f.jpg', { type: 'image/jpeg' }),
    );
    await user.click(await within(dialog).findByRole('button', { name: 'Usar esta foto' }));
    expect(await within(dialog).findByRole('status')).toHaveTextContent('Foto enviada.');
    await user.click(within(dialog).getByRole('button', { name: 'Remover foto' }));

    // Assert
    expect(photos).toEqual([
      { id: RAFAEL, imageId: IMAGE_ID },
      { id: RAFAEL, imageId: null },
    ]);
  });

  it('no cadastro novo avisa que a foto vem depois de salvar', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();

    // Act
    await user.click(await screen.findByRole('button', { name: 'Novo profissional' }));

    // Assert
    expect(screen.getByRole('dialog')).toHaveTextContent('Salve o cadastro para adicionar a foto.');
  });
});
