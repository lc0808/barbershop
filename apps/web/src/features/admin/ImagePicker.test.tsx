import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { server } from '../../test/server';
import { ImagePicker } from './ImagePicker';

const rendered: { rect: unknown; grayscale: boolean }[] = [];

vi.mock('../../lib/imageFile', () => ({
  loadImage: vi.fn(async () => ({ width: 4000, height: 3000, url: 'blob:foto', source: {} })),
  renderCrop: vi.fn(async (_source: unknown, rect: unknown, options: { grayscale: boolean }) => {
    rendered.push({ rect, grayscale: options.grayscale });
    return new Blob(['webp'], { type: 'image/jpeg' });
  }),
  releaseImage: vi.fn(),
}));

let uploads: number;

beforeEach(() => {
  rendered.length = 0;
  uploads = 0;
  server.use(
    http.post(`${API_URL}/admin/images`, () => {
      uploads += 1;
      return HttpResponse.json(
        {
          image: {
            id: 'a'.repeat(64),
            url: `/api/public/images/${'a'.repeat(64)}.webp`,
            width: 1600,
            height: 1600,
            sizeBytes: 9000,
          },
        },
        { status: 201 },
      );
    }),
  );
});

/** Monta o seletor de foto quadrada com opção de preto e branco. */
function renderPicker(onUploaded = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ImagePicker
        label="Foto do profissional"
        aspect={1}
        grayscaleOption
        currentUrl={null}
        onUploaded={onUploaded}
      />
    </QueryClientProvider>,
  );
  return onUploaded;
}

/** Escolhe um arquivo no campo. */
async function choose(user: ReturnType<typeof userEvent.setup>) {
  await user.upload(
    screen.getByLabelText('Escolher foto'),
    new File(['jpg'], 'foto.jpg', { type: 'image/jpeg' }),
  );
}

describe('ImagePicker', () => {
  it('aceita só formatos que a API lê (iPhone converte HEIC para JPEG)', () => {
    // Act
    renderPicker();

    // Assert
    expect(screen.getByLabelText('Escolher foto')).toHaveAttribute(
      'accept',
      'image/jpeg,image/png,image/webp',
    );
  });

  it('corta, ajusta pelo teclado, envia e devolve a imagem', async () => {
    // Arrange
    const user = userEvent.setup();
    const onUploaded = renderPicker();
    await choose(user);
    const area = await screen.findByRole('group', { name: 'Ajuste o enquadramento' });

    // Act
    fireEvent.keyDown(within(area).getByRole('img', { name: 'Prévia do recorte' }), { key: '+' });
    fireEvent.change(screen.getByRole('slider', { name: 'Zoom' }), { target: { value: '2' } });
    fireEvent.keyDown(within(area).getByRole('img', { name: 'Prévia do recorte' }), { key: 'ArrowLeft' });
    await user.click(screen.getByRole('checkbox', { name: 'Preto e branco' }));
    await user.click(screen.getByRole('button', { name: 'Usar esta foto' }));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('Foto enviada.');
    expect(uploads).toBe(1);
    expect(rendered).toEqual([{ rect: { sx: 938, sy: 750, sw: 1500, sh: 1500 }, grayscale: true }]);
    expect(onUploaded).toHaveBeenCalledWith(expect.objectContaining({ id: 'a'.repeat(64) }));
  });

  it('mostra o erro da API em português e permite tentar de novo', async () => {
    // Arrange
    server.use(
      http.post(`${API_URL}/admin/images`, () =>
        HttpResponse.json({ error: { code: 'UNSUPPORTED_IMAGE' } }, { status: 415 }),
      ),
    );
    const user = userEvent.setup();
    renderPicker();
    await choose(user);

    // Act
    await user.click(await screen.findByRole('button', { name: 'Usar esta foto' }));

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('Esse arquivo não é uma foto aceita.');
    expect(screen.getByRole('button', { name: 'Usar esta foto' })).toBeEnabled();
  });

  it('cancelar volta para a foto atual sem enviar', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPicker();
    await choose(user);

    // Act
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));

    // Assert
    expect(screen.queryByRole('group', { name: 'Ajuste o enquadramento' })).not.toBeInTheDocument();
    await act(async () => {});
    expect(uploads).toBe(0);
  });
});
