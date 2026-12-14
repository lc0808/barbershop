import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_URL } from '../../lib/api';
import { renderRoute } from '../../test/render';
import { BEARD, CUT, TOKEN, server } from '../../test/server';
import { DetailsStep } from './DetailsStep';

const PATH = '/agendar/dados';
const URL_FULL = `${PATH}?servicos=${CUT},${BEARD}&profissional=any&data=2026-12-15&hora=2026-12-15T16%3A15%3A00.000Z`;

/** Preenche nome e celular válidos. */
async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Nome'), 'Ana Souza');
  await user.type(screen.getByLabelText('WhatsApp'), '11987654321');
}

describe('DetailsStep', () => {
  it('mostra o resumo no fuso da barbearia e aplica a máscara no celular', async () => {
    // Arrange
    const user = userEvent.setup();
    renderRoute(<DetailsStep />, { path: PATH, url: URL_FULL });

    // Act
    await fill(user);

    // Assert
    const summary = screen.getByRole('complementary', { name: 'Resumo' });
    expect(await within(summary).findByText('Terça, 15 de dezembro')).toBeInTheDocument();
    expect(within(summary).getByText('13:15–14:25')).toBeInTheDocument();
    expect(within(summary).getByText('Qualquer profissional')).toBeInTheDocument();
    expect(within(summary).getByText('R$ 80')).toBeInTheDocument();
    expect(screen.getByLabelText('WhatsApp')).toHaveValue('(11) 98765-4321');
  });

  it('valida antes de enviar e liga a mensagem ao campo', async () => {
    // Arrange
    const user = userEvent.setup();
    let calls = 0;
    server.use(
      http.post(`${API_URL}/public/bookings`, () => {
        calls += 1;
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    renderRoute(<DetailsStep />, { path: PATH, url: URL_FULL });

    // Act
    await user.type(screen.getByLabelText('WhatsApp'), '1133334444');
    await user.click(
      within(screen.getByRole('complementary', { name: 'Resumo' })).getByRole('button', {
        name: 'Confirmar agendamento',
      }),
    );

    // Assert
    expect(screen.getByLabelText('Nome')).toHaveAccessibleDescription(/pelo menos 2 letras/);
    expect(screen.getByLabelText('WhatsApp')).toHaveAttribute('aria-invalid', 'true');
    expect(calls).toBe(0);
  });

  it('envia o agendamento e abre a confirmação', async () => {
    // Arrange
    const user = userEvent.setup();
    let body: unknown;
    server.use(
      http.post(`${API_URL}/public/bookings`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ manageToken: TOKEN }, { status: 201 });
      }),
    );
    renderRoute(<DetailsStep />, { path: PATH, url: URL_FULL });

    // Act
    await fill(user);
    await user.click(
      within(screen.getByRole('complementary', { name: 'Resumo' })).getByRole('button', {
        name: 'Confirmar agendamento',
      }),
    );

    // Assert
    expect(await screen.findByText('outra rota')).toBeInTheDocument();
    expect(body).toEqual({
      serviceIds: [CUT, BEARD],
      professionalId: 'any',
      startsAt: '2026-12-15T16:15:00.000Z',
      customer: { name: 'Ana Souza', phone: '(11) 98765-4321' },
    });
  });

  it('mostra erro de negócio da API sem sair da tela', async () => {
    // Arrange
    const user = userEvent.setup();
    server.use(
      http.post(`${API_URL}/public/bookings`, () =>
        HttpResponse.json({ error: { code: 'BOOKING_LIMIT_REACHED' } }, { status: 409 }),
      ),
    );
    renderRoute(<DetailsStep />, { path: PATH, url: URL_FULL });

    // Act
    await fill(user);
    await user.click(
      within(screen.getByRole('complementary', { name: 'Resumo' })).getByRole('button', {
        name: 'Confirmar agendamento',
      }),
    );

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('2 horários marcados');
  });

  it('sem horário escolhido volta ao passo 3', async () => {
    // Act
    renderRoute(<DetailsStep />, { path: PATH, url: `${PATH}?servicos=${CUT}&profissional=any` });

    // Assert
    expect(await screen.findByText('outra rota')).toBeInTheDocument();
  });
});
