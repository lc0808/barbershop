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

  it('sem serviço escolhido volta ao passo 1', async () => {
    // Act
    renderRoute(<ProfessionalStep />, { path: PATH, url: PATH });

    // Assert
    expect(await screen.findByText('outra rota')).toBeInTheDocument();
  });
});
