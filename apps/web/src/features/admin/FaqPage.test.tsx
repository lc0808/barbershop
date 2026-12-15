import type { AdminFaqBody, AdminFaqItem } from '@barbershop/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../../lib/api';
import { ADMIN } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { server } from '../../test/server';
import { FaqPage } from './FaqPage';

let items: AdminFaqItem[];
let created: AdminFaqBody[];
let edited: { id: string; body: AdminFaqBody }[];
let removed: string[];
let orders: string[][];

beforeEach(() => {
  created = [];
  edited = [];
  removed = [];
  orders = [];
  items = [
    { id: 'f1', question: 'Aceita cartão?', answer: 'Sim, crédito e débito.' },
    { id: 'f2', question: 'Tem estacionamento?', answer: 'Zona azul na rua.' },
  ];
  server.use(
    http.get(`${API_URL}/admin/faq`, () => HttpResponse.json({ items })),
    http.post(`${API_URL}/admin/faq`, async ({ request }) => {
      const body = (await request.json()) as AdminFaqBody;
      created.push(body);
      return HttpResponse.json({ item: { id: 'f9', ...body } }, { status: 201 });
    }),
    http.put(`${API_URL}/admin/faq/order`, async ({ request }) => {
      orders.push(((await request.json()) as { ids: string[] }).ids);
      return new HttpResponse(null, { status: 204 });
    }),
    http.put(`${API_URL}/admin/faq/:id`, async ({ request, params }) => {
      const body = (await request.json()) as AdminFaqBody;
      edited.push({ id: String(params.id), body });
      return HttpResponse.json({ item: { id: String(params.id), ...body } });
    }),
    http.delete(`${API_URL}/admin/faq/:id`, ({ params }) => {
      removed.push(String(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

/** Abre a tela de perguntas como admin. */
function renderPage() {
  return renderRoutes(
    [{ path: '/painel/perguntas', element: <FaqPage user={ADMIN} /> }],
    '/painel/perguntas',
  );
}

describe('tela de perguntas frequentes', () => {
  it('lista pergunta e resposta e cria uma nova', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByRole('listitem', { name: 'Aceita cartão?' })).toHaveTextContent(
      'Sim, crédito e débito.',
    );

    // Act
    await user.click(screen.getByRole('button', { name: 'Nova pergunta' }));
    const dialog = screen.getByRole('dialog', { name: 'Nova pergunta' });
    await user.type(within(dialog).getByLabelText('Pergunta'), 'Atende criança?');
    await user.type(within(dialog).getByLabelText('Resposta'), 'Sim, a partir de 3 anos.');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar pergunta' }));

    // Assert
    expect(created).toEqual([{ question: 'Atende criança?', answer: 'Sim, a partir de 3 anos.' }]);
    expect(await screen.findByRole('status')).toHaveTextContent('Pergunta salva.');
  });

  it('confere o tamanho no aparelho', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Nova pergunta' }));
    const dialog = screen.getByRole('dialog', { name: 'Nova pergunta' });

    // Act
    await user.type(within(dialog).getByLabelText('Pergunta'), 'Oi?');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar pergunta' }));

    // Assert
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'A pergunta precisa de 5 a 160 letras e a resposta, de 5 a 800.',
    );
    expect(created).toEqual([]);
  });

  it('edita uma pergunta', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Editar Aceita cartão?' }));
    const dialog = screen.getByRole('dialog', { name: 'Editar pergunta' });

    // Act
    await user.type(within(dialog).getByLabelText('Resposta'), ' Pix também.');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar pergunta' }));

    // Assert
    expect(edited).toEqual([
      { id: 'f1', body: { question: 'Aceita cartão?', answer: 'Sim, crédito e débito. Pix também.' } },
    ]);
  });

  it('exclui com confirmação na linha', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    const row = await screen.findByRole('listitem', { name: 'Tem estacionamento?' });

    // Act
    await user.click(within(row).getByRole('button', { name: 'Excluir' }));
    expect(removed).toEqual([]);
    await user.click(within(row).getByRole('button', { name: 'Excluir pergunta' }));

    // Assert
    expect(removed).toEqual(['f2']);
  });

  it('desce uma pergunta e grava a ordem', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();

    // Act
    await user.click(await screen.findByRole('button', { name: 'Descer Aceita cartão?' }));

    // Assert
    expect(orders).toEqual([['f2', 'f1']]);
  });
});
