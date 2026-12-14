import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../test/render';
import { BEARD, COMBO, COMBO_SERVICE, CUT, RAFAEL, server, services } from '../../test/server';
import { http, HttpResponse } from 'msw';
import { API_URL } from '../../lib/api';
import { ServicesStep } from './ServicesStep';

const PATH = '/agendar/servicos';

describe('ServicesStep', () => {
  it('soma os serviços marcados no resumo e só libera o próximo passo com pelo menos um', async () => {
    // Arrange
    const user = userEvent.setup();
    renderRoute(<ServicesStep />, { path: PATH, url: PATH });
    const summary = screen.getByRole('complementary', { name: 'Resumo' });
    expect(within(summary).getByRole('button', { name: 'Escolha ao menos um serviço' })).toBeDisabled();

    // Act
    await user.click(await screen.findByRole('checkbox', { name: /Corte/ }));
    await user.click(screen.getByRole('checkbox', { name: /Barba/ }));

    // Assert
    expect(within(summary).getByText('R$ 80')).toBeInTheDocument();
    expect(within(summary).getByRole('link', { name: 'Continuar' })).toHaveAttribute(
      'href',
      `/agendar/profissional?servicos=${CUT}%2C${BEARD}`,
    );
  });

  it('ao incluir um serviço mantém profissional e dia e descarta só o horário', async () => {
    // Arrange
    const user = userEvent.setup();
    renderRoute(<ServicesStep />, {
      path: PATH,
      url: `${PATH}?servicos=${CUT}&profissional=${RAFAEL}&data=2026-12-15&hora=2026-12-15T16%3A15%3A00.000Z`,
    });
    const summary = screen.getByRole('complementary', { name: 'Resumo' });

    // Act
    await user.click(await screen.findByRole('checkbox', { name: /Barba/ }));

    // Assert
    expect(within(summary).getByRole('link', { name: 'Continuar' })).toHaveAttribute(
      'href',
      `/agendar/profissional?servicos=${CUT}%2C${BEARD}&profissional=${RAFAEL}&data=2026-12-15`,
    );
  });

  it('lê os serviços já escolhidos da URL', async () => {
    // Act
    renderRoute(<ServicesStep />, { path: PATH, url: `${PATH}?servicos=${BEARD}` });

    // Assert
    expect(await screen.findByRole('checkbox', { name: /Barba/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Corte/ })).not.toBeChecked();
  });

  it('mostra o selo de mais pedido e a economia do combo', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/public/services`, () =>
        HttpResponse.json({ services: [...services.services, COMBO_SERVICE] }),
      ),
    );

    // Act
    renderRoute(<ServicesStep />, { path: PATH, url: PATH });

    // Assert
    expect(
      await screen.findByRole('checkbox', { name: /Corte \+ barba.*R\$ 10 a menos/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /^Corte.*Mais pedido/ })).toBeInTheDocument();
  });

  it('ao marcar um combo desmarca e trava as partes dele, sem cobrar em dobro', async () => {
    // Arrange
    const user = userEvent.setup();
    server.use(
      http.get(`${API_URL}/public/services`, () =>
        HttpResponse.json({ services: [...services.services, COMBO_SERVICE] }),
      ),
    );
    renderRoute(<ServicesStep />, { path: PATH, url: `${PATH}?servicos=${CUT}` });
    const summary = screen.getByRole('complementary', { name: 'Resumo' });
    expect(await screen.findByRole('checkbox', { name: /^Corte(?! \+)/ })).toBeChecked();

    // Act
    await user.click(screen.getByRole('checkbox', { name: /^Corte \+ barba/ }));

    // Assert
    const cut = screen.getByRole('checkbox', { name: /^Corte(?! \+)/ });
    expect(cut).not.toBeChecked();
    expect(cut).toBeDisabled();
    expect(cut).toHaveAccessibleName(/Incluso em Corte \+ barba/);
    expect(screen.getByRole('checkbox', { name: /^Barba/ })).toBeDisabled();
    expect(within(summary).getAllByText('R$ 70').length).toBeGreaterThan(0);
    expect(summary).not.toHaveTextContent('R$ 115');
    expect(within(summary).getByRole('link', { name: 'Continuar' })).toHaveAttribute(
      'href',
      `/agendar/profissional?servicos=${COMBO}`,
    );

    // Act
    await user.click(screen.getByRole('checkbox', { name: /^Corte \+ barba/ }));

    // Assert
    expect(screen.getByRole('checkbox', { name: /^Corte(?! \+)/ })).toBeEnabled();
  });
});
