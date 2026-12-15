import type { AdminGalleryBody, AdminGalleryPhoto, AdminGalleryUpdateBody } from '@barbershop/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { ADMIN } from '../../test/admin';
import { renderRoutes } from '../../test/render';
import { server } from '../../test/server';
import { GalleryPage } from './GalleryPage';

vi.mock('../../lib/imageFile', () => ({
  loadImage: vi.fn(async () => ({ width: 800, height: 1000, url: 'blob:foto', source: {} })),
  renderCrop: vi.fn(async () => new Blob(['jpg'], { type: 'image/jpeg' })),
  releaseImage: vi.fn(),
}));

const IMAGE_ID = 'd'.repeat(64);
const RAFAEL = '11111111-1111-4111-8111-111111111111';

let photos: AdminGalleryPhoto[];
let created: AdminGalleryBody[];
let edited: { id: string; body: AdminGalleryUpdateBody }[];
let removed: string[];
let orders: string[][];

beforeEach(() => {
  created = [];
  edited = [];
  removed = [];
  orders = [];
  photos = [
    {
      id: 'g1',
      imageUrl: '/demo/g1.jpg',
      alt: 'Degradê navalhado',
      style: 'Degradê',
      professionalId: RAFAEL,
    },
    { id: 'g2', imageUrl: '/demo/g2.jpg', alt: 'Barba desenhada', style: 'Barba', professionalId: null },
  ];
  server.use(
    http.get(`${API_URL}/admin/gallery`, () => HttpResponse.json({ photos })),
    http.get(`${API_URL}/admin/professionals`, () =>
      HttpResponse.json({
        professionals: [
          {
            id: RAFAEL,
            name: 'Rafael',
            bio: null,
            photoUrl: null,
            grayscale: false,
            active: true,
            serviceIds: [],
          },
        ],
      }),
    ),
    http.post(`${API_URL}/admin/images`, () =>
      HttpResponse.json(
        {
          image: {
            id: IMAGE_ID,
            url: `/api/public/images/${IMAGE_ID}.webp`,
            width: 800,
            height: 1000,
            sizeBytes: 1,
          },
        },
        { status: 201 },
      ),
    ),
    http.post(`${API_URL}/admin/gallery`, async ({ request }) => {
      const body = (await request.json()) as AdminGalleryBody;
      created.push(body);
      return HttpResponse.json(
        {
          photo: {
            id: 'g9',
            imageUrl: `/api/public/images/${IMAGE_ID}.webp`,
            alt: body.alt,
            style: body.style,
            professionalId: body.professionalId ?? null,
          },
        },
        { status: 201 },
      );
    }),
    http.put(`${API_URL}/admin/gallery/order`, async ({ request }) => {
      orders.push(((await request.json()) as { ids: string[] }).ids);
      return new HttpResponse(null, { status: 204 });
    }),
    http.put(`${API_URL}/admin/gallery/:id`, async ({ request, params }) => {
      const body = (await request.json()) as AdminGalleryUpdateBody;
      edited.push({ id: String(params.id), body });
      return HttpResponse.json({
        photo: {
          id: String(params.id),
          imageUrl: '/demo/g1.jpg',
          ...body,
          professionalId: body.professionalId ?? null,
        },
      });
    }),
    http.delete(`${API_URL}/admin/gallery/:id`, ({ params }) => {
      removed.push(String(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

/** Abre a galeria como admin. */
function renderPage() {
  return renderRoutes(
    [{ path: '/painel/galeria', element: <GalleryPage user={ADMIN} /> }],
    '/painel/galeria',
  );
}

describe('tela da galeria', () => {
  it('lista as fotos com descrição, estilo e profissional e mostra o total', async () => {
    // Act
    renderPage();

    // Assert
    const row = await screen.findByRole('listitem', { name: 'Degradê navalhado' });
    expect(within(row).getByRole('img', { name: 'Degradê navalhado' })).toHaveAttribute(
      'src',
      '/demo/g1.jpg',
    );
    expect(row).toHaveTextContent('Degradê · Rafael');
    expect(screen.getByText('2 de 60 fotos')).toBeInTheDocument();
  });

  it('envia uma foto com o estilo e o profissional escolhidos, descrição preenchida pelo estilo', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('listitem', { name: 'Degradê navalhado' });

    // Act
    await user.click(screen.getByLabelText('Estilo da próxima foto'));
    await user.paste('Corte social');
    await user.selectOptions(screen.getByLabelText('Profissional (opcional)'), 'Rafael');
    await user.upload(
      screen.getByLabelText('Escolher foto'),
      new File(['jpg'], 'f.jpg', { type: 'image/jpeg' }),
    );
    await user.click(await screen.findByRole('button', { name: 'Usar esta foto' }));

    // Assert
    expect(await screen.findByText('Foto adicionada à galeria.')).toBeInTheDocument();
    expect(created).toEqual([
      { imageId: IMAGE_ID, alt: 'Corte social', style: 'Corte social', professionalId: RAFAEL },
    ]);
  });

  it('sem estilo, pede o estilo antes de escolher a foto', async () => {
    // Act
    renderPage();
    await screen.findByRole('listitem', { name: 'Degradê navalhado' });

    // Assert
    expect(screen.queryByLabelText('Escolher foto')).not.toBeInTheDocument();
    expect(screen.getByText('Escreva o estilo para liberar o envio.')).toBeInTheDocument();
  });

  it('edita a descrição, reordena e exclui com confirmação', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage();
    const row = await screen.findByRole('listitem', { name: 'Degradê navalhado' });

    // Act
    await user.click(within(row).getByRole('button', { name: 'Editar Degradê navalhado' }));
    const dialog = screen.getByRole('dialog', { name: 'Editar foto' });
    const alt = within(dialog).getByLabelText('Descrição da foto');
    await user.clear(alt);
    await user.click(alt);
    await user.paste('Degradê com risca');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar foto' }));
    await screen.findByText('Foto salva.');
    await user.click(screen.getByRole('button', { name: 'Descer Degradê navalhado' }));
    const second = screen.getByRole('listitem', { name: 'Barba desenhada' });
    await user.click(within(second).getByRole('button', { name: 'Excluir' }));
    await user.click(within(second).getByRole('button', { name: 'Excluir foto' }));

    // Assert
    expect(edited).toEqual([
      { id: 'g1', body: { alt: 'Degradê com risca', style: 'Degradê', professionalId: RAFAEL } },
    ]);
    expect(orders).toEqual([['g2', 'g1']]);
    expect(await screen.findByText('Foto excluída.')).toBeInTheDocument();
    expect(removed).toEqual(['g2']);
  });

  it('galeria cheia esconde o envio e explica', async () => {
    // Arrange
    photos = Array.from({ length: 60 }, (_, index) => ({
      id: `p${index}`,
      imageUrl: '/demo/g.jpg',
      alt: `Foto ${index}`,
      style: 'Corte',
      professionalId: null,
    }));

    // Act
    renderPage();

    // Assert
    expect(
      await screen.findByText('A galeria chegou a 60 fotos. Exclua uma para enviar outra.'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Estilo da próxima foto')).not.toBeInTheDocument();
  });
});
