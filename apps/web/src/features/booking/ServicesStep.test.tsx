import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../test/render';
import { BEARD, CUT } from '../../test/server';
import { ServicesStep } from './ServicesStep';

const PATH = '/agendar/servicos';

describe('ServicesStep', () => {
  it('soma duração e preço dos serviços marcados e só libera o próximo passo com pelo menos um', async () => {
    // Arrange
    const user = userEvent.setup();
    renderRoute(<ServicesStep />, { path: PATH, url: PATH });
    const summary = screen.getByRole('region', { name: 'Resumo' });
    expect(within(summary).getByRole('button', { name: /Continuar/ })).toBeDisabled();

    // Act
    await user.click(await screen.findByRole('checkbox', { name: /Corte/ }));
    await user.click(screen.getByRole('checkbox', { name: /Barba/ }));

    // Assert
    expect(within(summary).getByText('2 serviços · 70 min · R$ 80')).toBeInTheDocument();
    expect(within(summary).getByRole('link', { name: /Continuar/ })).toHaveAttribute(
      'href',
      `/agendar/profissional?servicos=${CUT}%2C${BEARD}`,
    );
  });

  it('lê os serviços já escolhidos da URL', async () => {
    // Act
    renderRoute(<ServicesStep />, { path: PATH, url: `${PATH}?servicos=${BEARD}` });

    // Assert
    expect(await screen.findByRole('checkbox', { name: /Barba/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Corte/ })).not.toBeChecked();
  });
});
