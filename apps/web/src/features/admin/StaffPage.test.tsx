import type { AdminStaffBody, AdminStaffView } from '@barbershop/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../../lib/api';
import { ADMIN } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { DIEGO, RAFAEL, server } from '../../test/server';
import { StaffPage } from './StaffPage';

let staff: AdminStaffView[];
let created: AdminStaffBody[];
let resets: string[];
let toggles: { id: string; active: boolean }[];

beforeEach(() => {
  created = [];
  resets = [];
  toggles = [];
  staff = [
    {
      id: 'u1',
      email: 'dono@barbearia.com',
      role: 'admin',
      professionalId: null,
      name: 'dono@barbearia.com',
      active: true,
    },
    {
      id: 'u2',
      email: 'rafael@barbearia.com',
      role: 'professional',
      professionalId: RAFAEL,
      name: 'Rafael',
      active: true,
    },
  ];
  server.use(
    http.get(`${API_URL}/admin/staff`, () => HttpResponse.json({ staff })),
    http.get(`${API_URL}/admin/professionals`, () =>
      HttpResponse.json({
        professionals: [
          {
            id: RAFAEL,
            name: 'Rafael',
            active: true,
            access: { userId: 'u2', email: 'rafael@barbearia.com', active: true },
          },
          { id: DIEGO, name: 'Diego', active: true, access: null },
          { id: 'p3', name: 'Inativo', active: false, access: null },
        ],
      }),
    ),
    http.post(`${API_URL}/admin/staff`, async ({ request }) => {
      const body = (await request.json()) as AdminStaffBody;
      created.push(body);
      if (body.email === 'repetido@barbearia.com')
        return HttpResponse.json({ error: { code: 'EMAIL_TAKEN' } }, { status: 409 });
      return HttpResponse.json(
        {
          user: {
            id: 'u9',
            email: body.email,
            role: body.role,
            professionalId: body.professionalId ?? null,
            name: 'Diego',
            active: true,
          },
          temporaryPassword: 'Abc23defGhj45kmN',
        },
        { status: 201 },
      );
    }),
    http.post(`${API_URL}/admin/staff/:id/reset-password`, ({ params }) => {
      resets.push(String(params.id));
      return HttpResponse.json({ temporaryPassword: 'Zxc98vbnMqw76rtY' });
    }),
    http.put(`${API_URL}/admin/staff/:id`, async ({ request, params }) => {
      const { active } = (await request.json()) as { active: boolean };
      toggles.push({ id: String(params.id), active });
      const user = staff.find((item) => item.id === params.id);
      return HttpResponse.json({ user: { ...user, active } });
    }),
  );
});

/** Abre a tela de acessos como admin. */
function renderPage() {
  return renderRoutes([{ path: '/painel/equipe', element: <StaffPage user={ADMIN} /> }], '/painel/equipe');
}

describe('tela de acessos', () => {
  it('lista e-mail, papel e marca o próprio acesso, sem botão de desativar nele', async () => {
    // Act
    renderPage();

    // Assert
    const me = await screen.findByRole('listitem', { name: 'dono@barbearia.com' });
    expect(me).toHaveTextContent('Administrador');
    expect(me).toHaveTextContent('Você');
    expect(within(me).queryByRole('button', { name: /Desativar/ })).not.toBeInTheDocument();
    const rafael = screen.getByRole('listitem', { name: 'rafael@barbearia.com' });
    expect(rafael).toHaveTextContent('Profissional · Rafael');
  });

  it('cria acesso de profissional e mostra a senha provisória uma vez, com copiar', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Novo acesso' }));
    const dialog = screen.getByRole('dialog', { name: 'Novo acesso' });

    // Act
    expect(
      within(dialog)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Diego']);
    await user.type(within(dialog).getByLabelText('E-mail'), 'diego@barbearia.com');
    await user.click(within(dialog).getByRole('button', { name: 'Criar acesso' }));

    // Assert
    expect(created).toEqual([{ email: 'diego@barbearia.com', role: 'professional', professionalId: DIEGO }]);
    const shown = await screen.findByRole('dialog', { name: 'Senha provisória' });
    expect(within(shown).getByLabelText('Senha de diego@barbearia.com')).toHaveValue('Abc23defGhj45kmN');
    expect(shown).toHaveTextContent('Ela não aparece de novo');
    await user.click(within(shown).getByRole('button', { name: 'Copiar senha' }));
    expect(await navigator.clipboard.readText()).toBe('Abc23defGhj45kmN');
    expect(within(shown).getByRole('button', { name: 'Senha copiada' })).toBeInTheDocument();
  });

  it('cria admin sem escolher profissional e mostra erro da API', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Novo acesso' }));
    const dialog = screen.getByRole('dialog', { name: 'Novo acesso' });

    // Act
    await user.click(within(dialog).getByRole('radio', { name: 'Administrador' }));
    expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('E-mail'), 'repetido@barbearia.com');
    await user.click(within(dialog).getByRole('button', { name: 'Criar acesso' }));

    // Assert
    expect(created).toEqual([{ email: 'repetido@barbearia.com', role: 'admin' }]);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Esse e-mail já tem acesso ao painel.',
    );
  });

  it('nova senha pede confirmação e mostra a senha gerada', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    const rafael = await screen.findByRole('listitem', { name: 'rafael@barbearia.com' });

    // Act
    await user.click(within(rafael).getByRole('button', { name: 'Nova senha' }));
    expect(resets).toEqual([]);
    expect(rafael).toHaveTextContent('A senha atual para de funcionar e quem estiver logado sai.');
    await user.click(within(rafael).getByRole('button', { name: 'Gerar nova senha' }));

    // Assert
    expect(resets).toEqual(['u2']);
    const shown = await screen.findByRole('dialog', { name: 'Senha provisória' });
    expect(within(shown).getByLabelText('Senha de rafael@barbearia.com')).toHaveValue('Zxc98vbnMqw76rtY');
  });

  it('desativa com confirmação e depois permite reativar', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    const rafael = await screen.findByRole('listitem', { name: 'rafael@barbearia.com' });

    // Act
    await user.click(within(rafael).getByRole('button', { name: 'Desativar' }));
    staff = [staff[0] as AdminStaffView, { ...(staff[1] as AdminStaffView), active: false }];
    await user.click(within(rafael).getByRole('button', { name: 'Desativar acesso' }));

    // Assert
    expect(toggles).toEqual([{ id: 'u2', active: false }]);
    const updated = await screen.findByRole('listitem', { name: 'rafael@barbearia.com' });
    expect(await within(updated).findByText('Desativado')).toBeInTheDocument();
    await user.click(within(updated).getByRole('button', { name: 'Reativar' }));
    expect(toggles).toEqual([
      { id: 'u2', active: false },
      { id: 'u2', active: true },
    ]);
  });
});
