import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ADMIN, RAFAEL_USER } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { HoursPage } from './HoursPage';
import { TimeOffPage } from './TimeOffPage';

describe('menu do painel', () => {
  it('admin vê Agenda, Folgas e Horários, com a página atual marcada', async () => {
    // Act
    renderRoutes([{ path: '/painel/folgas', element: <TimeOffPage user={ADMIN} /> }], '/painel/folgas');

    // Assert
    const nav = await screen.findByRole('navigation', { name: 'Painel' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Agenda', 'Folgas', 'Horários']);
    expect(within(nav).getByRole('link', { name: 'Folgas' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Agenda' })).toHaveAttribute('href', '/painel');
    expect(screen.getByRole('heading', { level: 1, name: 'Folgas e bloqueios' })).toBeInTheDocument();
  });

  it('profissional não vê Horários', async () => {
    // Act
    renderRoutes([{ path: '/painel/folgas', element: <TimeOffPage user={RAFAEL_USER} /> }], '/painel/folgas');

    // Assert
    const nav = await screen.findByRole('navigation', { name: 'Painel' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Agenda', 'Folgas']);
  });

  it('admin abre Horários', async () => {
    // Act
    renderRoutes([{ path: '/painel/horarios', element: <HoursPage user={ADMIN} /> }], '/painel/horarios');

    // Assert
    expect(await screen.findByRole('heading', { level: 1, name: 'Horários da equipe' })).toBeInTheDocument();
  });

  it('profissional que abre Horários volta para a agenda', async () => {
    // Act
    renderRoutes(
      [
        { path: '/painel/horarios', element: <HoursPage user={RAFAEL_USER} /> },
        { path: '/painel', element: <p>agenda</p> },
      ],
      '/painel/horarios',
    );

    // Assert
    expect(await screen.findByText('agenda')).toBeInTheDocument();
  });
});
