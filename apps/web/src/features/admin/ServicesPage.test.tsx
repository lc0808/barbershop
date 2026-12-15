import type { AdminServiceBody, AdminServiceView } from '@barbershop/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../../lib/api';
import { ADMIN } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { DIEGO, RAFAEL, server } from '../../test/server';
import { ServicesPage } from './ServicesPage';

let services: AdminServiceView[];
let created: AdminServiceBody[];
let updated: { id: string; body: AdminServiceBody & { active: boolean } }[];
let orders: string[][];

/** Serviço de exemplo para a lista. */
function service(extra: Partial<AdminServiceView> & Pick<AdminServiceView, 'id' | 'name'>): AdminServiceView {
  return {
    description: null,
    durationMin: 30,
    priceCents: 4500,
    active: true,
    sortOrder: 0,
    category: 'Cabelo',
    includes: [],
    popular: false,
    comboOf: [],
    professionalIds: [RAFAEL],
    ...extra,
  };
}

beforeEach(() => {
  created = [];
  updated = [];
  orders = [];
  services = [
    service({ id: 's1', name: 'Corte', popular: true, professionalIds: [RAFAEL, DIEGO] }),
    service({ id: 's2', name: 'Barba', category: 'Barba', durationMin: 20, priceCents: 3550 }),
    service({ id: 's3', name: 'Degradê', durationMin: 40 }),
    service({ id: 's4', name: 'Corte + barba', category: 'Combos', comboOf: ['s1', 's2'] }),
    service({ id: 's5', name: 'Platinado', active: false }),
  ];
  server.use(
    http.get(`${API_URL}/admin/services`, () => HttpResponse.json({ services })),
    http.get(`${API_URL}/admin/professionals`, () =>
      HttpResponse.json({
        professionals: [
          { id: RAFAEL, name: 'Rafael', active: true },
          { id: DIEGO, name: 'Diego', active: true },
        ],
      }),
    ),
    http.post(`${API_URL}/admin/services`, async ({ request }) => {
      const body = (await request.json()) as AdminServiceBody;
      created.push(body);
      return HttpResponse.json({ service: service({ id: 's9', name: body.name }) }, { status: 201 });
    }),
    http.put(`${API_URL}/admin/services/order`, async ({ request }) => {
      orders.push(((await request.json()) as { ids: string[] }).ids);
      return new HttpResponse(null, { status: 204 });
    }),
    http.put(`${API_URL}/admin/services/:id`, async ({ request, params }) => {
      const body = (await request.json()) as AdminServiceBody & { active: boolean };
      updated.push({ id: String(params.id), body });
      if (!body.active && params.id === 's1')
        return HttpResponse.json({ error: { code: 'INVALID_COMBO' } }, { status: 422 });
      return HttpResponse.json({ service: service({ id: String(params.id), name: body.name }) });
    }),
  );
});

/** Abre a tela de serviços como admin. */
function renderPage() {
  return renderRoutes(
    [{ path: '/painel/servicos', element: <ServicesPage user={ADMIN} /> }],
    '/painel/servicos',
  );
}

describe('tela de serviços', () => {
  it('agrupa por categoria, com duração, preço, selos e quem faz', async () => {
    // Act
    renderPage();

    // Assert
    const cabelo = await screen.findByRole('region', { name: 'Cabelo' });
    const corte = within(cabelo).getByRole('listitem', { name: 'Corte' });
    expect(corte).toHaveTextContent('30 min · R$ 45');
    expect(corte).toHaveTextContent('Mais pedido');
    expect(corte).toHaveTextContent('Rafael, Diego');
    expect(within(cabelo).getByRole('listitem', { name: 'Platinado' })).toHaveTextContent('Inativo');
    const combos = screen.getByRole('region', { name: 'Combos' });
    expect(within(combos).getByRole('listitem', { name: 'Corte + barba' })).toHaveTextContent(
      'Junta Corte e Barba',
    );
    expect(screen.getByRole('region', { name: 'Barba' })).toHaveTextContent('20 min · R$ 35,50');
  });

  it('cria um serviço com preço em reais, itens e quem faz', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Novo serviço' }));
    const dialog = screen.getByRole('dialog', { name: 'Novo serviço' });

    // Act
    await user.click(within(dialog).getByLabelText('Nome'));
    await user.paste('Pigmentação');
    await user.click(within(dialog).getByLabelText('Categoria'));
    await user.paste('Barba');
    await user.clear(within(dialog).getByLabelText('Duração (min)'));
    await user.click(within(dialog).getByLabelText('Duração (min)'));
    await user.paste('25');
    await user.click(within(dialog).getByLabelText('Preço (R$)'));
    await user.paste('30,50');
    await user.type(
      within(dialog).getByLabelText('O que inclui (um por linha)'),
      'Teste de cor{enter}Finalização',
    );
    await user.click(within(dialog).getByRole('checkbox', { name: 'Diego' }));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar serviço' }));

    // Assert
    expect(created).toEqual([
      {
        name: 'Pigmentação',
        category: 'Barba',
        durationMin: 25,
        priceCents: 3050,
        includes: ['Teste de cor', 'Finalização'],
        popular: false,
        comboOf: [],
        professionalIds: [DIEGO],
      },
    ]);
    expect(await screen.findByRole('status')).toHaveTextContent('Serviço salvo.');
  });

  it('confere no aparelho preço e duração antes de enviar', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Novo serviço' }));
    const dialog = screen.getByRole('dialog', { name: 'Novo serviço' });

    // Act
    await user.type(within(dialog).getByLabelText('Nome'), 'Teste');
    await user.clear(within(dialog).getByLabelText('Duração (min)'));
    await user.type(within(dialog).getByLabelText('Duração (min)'), '22');
    await user.type(within(dialog).getByLabelText('Preço (R$)'), 'abc');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar serviço' }));

    // Assert
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Duração de 5 a 480 minutos, de 5 em 5.');
    expect(created).toEqual([]);
  });

  it('edita, mostra o erro de combo ao desativar parte de combo', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Editar Corte' }));
    const dialog = screen.getByRole('dialog', { name: 'Editar serviço' });

    // Act
    expect(within(dialog).getByLabelText('Preço (R$)')).toHaveValue('45');
    await user.click(within(dialog).getByRole('checkbox', { name: 'Ativo (aparece no site)' }));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar serviço' }));

    // Assert
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('desative antes os combos');
    expect(updated[0]?.body).toMatchObject({
      name: 'Corte',
      active: false,
      priceCents: 4500,
      professionalIds: [RAFAEL, DIEGO],
    });
  });

  it('combo só oferece serviços ativos que não são combos', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Novo serviço' }));
    const parts = within(screen.getByRole('dialog')).getByRole('group', { name: 'Combo: junta os serviços' });

    // Assert
    expect(
      within(parts)
        .getAllByRole('checkbox')
        .map((box) => box.getAttribute('name') ?? (box as HTMLInputElement).labels?.[0]?.textContent),
    ).toEqual(['Corte', 'Barba', 'Degradê']);
  });

  it('sobe um serviço dentro da categoria e grava a ordem inteira', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();

    // Act
    await user.click(await screen.findByRole('button', { name: 'Subir Degradê' }));

    // Assert
    expect(orders).toEqual([['s3', 's2', 's1', 's4', 's5']]);
    expect(screen.getByRole('button', { name: 'Subir Corte' })).toBeDisabled();
  });
});
