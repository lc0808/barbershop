import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../test/render';
import { BEARD, CUT, RAFAEL } from '../../test/server';
import { ProfessionalStep } from './ProfessionalStep';

const PATH = '/agendar/profissional';

describe('ProfessionalStep', () => {
  it('oferece "qualquer profissional" primeiro e desabilita quem não faz todos os serviços, com o motivo', async () => {
    // Act
    renderRoute(<ProfessionalStep />, { path: PATH, url: `${PATH}?servicos=${CUT},${BEARD}` });

    // Assert
    const rafael = await screen.findByRole('link', { name: /Rafael/ });
    const options = within(screen.getByRole('main').querySelector('ul') as HTMLElement).getAllByRole('link');
    expect(options[0]).toHaveAccessibleName(/Qualquer profissional/);
    expect(options[0]).toHaveAttribute(
      'href',
      `/agendar/horario?servicos=${CUT}%2C${BEARD}&profissional=any`,
    );
    expect(rafael).toHaveAttribute(
      'href',
      `/agendar/horario?servicos=${CUT}%2C${BEARD}&profissional=${RAFAEL}`,
    );
    expect(screen.queryByRole('link', { name: /Diego/ })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Diego' })).toHaveTextContent('Não faz barba');
  });

  it('ao voltar para alterar destaca o profissional atual e mantém dia e horário só se ele não mudar', async () => {
    // Act
    renderRoute(<ProfessionalStep />, {
      path: PATH,
      url: `${PATH}?servicos=${CUT}&profissional=${RAFAEL}&data=2026-12-15&hora=2026-12-15T16%3A15%3A00.000Z`,
    });

    // Assert
    const rafael = await screen.findByRole('link', { name: /Rafael/ });
    expect(rafael).toHaveAttribute('aria-current', 'true');
    expect(rafael).toHaveAttribute(
      'href',
      `/agendar/horario?servicos=${CUT}&profissional=${RAFAEL}&data=2026-12-15&hora=2026-12-15T16%3A15%3A00.000Z`,
    );
    expect(screen.getByRole('link', { name: /Qualquer profissional/ })).toHaveAttribute(
      'href',
      `/agendar/horario?servicos=${CUT}&profissional=any&data=2026-12-15`,
    );
  });

  it('sem serviço escolhido volta ao passo 1', async () => {
    // Act
    renderRoute(<ProfessionalStep />, { path: PATH, url: PATH });

    // Assert
    expect(await screen.findByText('outra rota')).toBeInTheDocument();
  });
});
