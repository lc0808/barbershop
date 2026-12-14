import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../test/render';
import { BEARD, COMBO_SERVICE, CUT, RAFAEL, server, services } from '../../test/server';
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
});
