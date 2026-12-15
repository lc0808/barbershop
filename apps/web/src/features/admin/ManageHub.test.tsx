import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ADMIN, RAFAEL_USER } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { ManageHubPage, ManagePage } from './ManageHub';

describe('Mais: catálogo e configurações', () => {
  it('admin vê o item Mais no menu e os atalhos para cada tela', async () => {
    // Act
    renderRoutes([{ path: '/painel/mais', element: <ManageHubPage user={ADMIN} /> }], '/painel/mais');

    // Assert
    const nav = await screen.findByRole('navigation', { name: 'Painel' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Agenda', 'Folgas', 'Horários', 'Mais']);
    expect(within(nav).getByRole('link', { name: 'Mais' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { level: 1, name: 'Catálogo e configurações' })).toBeInTheDocument();
    const shortcuts = screen.getByRole('list', { name: 'Telas de catálogo e configurações' });
    expect(
      within(shortcuts)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual([
      '/painel/servicos',
      '/painel/profissionais',
      '/painel/equipe',
      '/painel/perguntas',
      '/painel/galeria',
      '/painel/configuracoes',
    ]);
  });

  it('numa tela do catálogo o Mais continua marcado e há link de volta', async () => {
    // Act
    renderRoutes(
      [{ path: '/painel/servicos', element: <ManagePage user={ADMIN} section="SERVICES" /> }],
      '/painel/servicos',
    );

    // Assert
    const nav = await screen.findByRole('navigation', { name: 'Painel' });
    expect(within(nav).getByRole('link', { name: 'Mais' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { level: 1, name: 'Serviços' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar para catálogo e configurações' })).toHaveAttribute(
      'href',
      '/painel/mais',
    );
  });

  it.each([
    ['/painel/mais', <ManageHubPage key="hub" user={RAFAEL_USER} />],
    ['/painel/servicos', <ManagePage key="page" user={RAFAEL_USER} section="SERVICES" />],
  ])('profissional que abre %s volta para a agenda', async (path, element) => {
    // Act
    renderRoutes(
      [
        { path, element },
        { path: '/painel', element: <p>agenda</p> },
      ],
      path,
    );

    // Assert
    expect(await screen.findByText('agenda')).toBeInTheDocument();
  });
});
