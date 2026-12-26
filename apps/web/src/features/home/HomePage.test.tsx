import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '../../lib/api';
import { renderRoute } from '../../test/render';
import {
  BEARD,
  COMBO_SERVICE,
  CUT,
  RAFAEL,
  business,
  server,
  services,
  slotsByDate,
} from '../../test/server';
import { HomePage } from './HomePage';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T15:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('HomePage', () => {
  it('não diz que está fechado enquanto o horário de funcionamento não chega', async () => {
    // Arrange
    server.use(http.get(`${API_URL}/public/business`, () => new Promise<never>(() => {})));

    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByRole('link', { name: 'Agendar Corte' })).toBeInTheDocument();
    expect(screen.getByText('Segunda')).toBeInTheDocument();
    expect(screen.queryByText('Fechado')).not.toBeInTheDocument();
  });

  it('mostra o título, o status de aberto, os serviços e a equipe', async () => {
    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Corte e barba com hora marcada');
    expect(await screen.findByText('Aberto agora, fecha às 19:00')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Agendar Corte' })).toHaveAttribute(
      'href',
      `/agendar/profissional?servicos=${CUT}`,
    );
    expect(screen.getByText('R$ 45')).toBeInTheDocument();
    expect(screen.getByText('Corte e barba')).toBeInTheDocument();
  });

  it('mostra fechado e a próxima abertura fora do horário', async () => {
    // Arrange
    vi.setSystemTime(new Date('2026-12-15T23:00:00Z'));

    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByText('Fechado, abre sábado às 09:00')).toBeInTheDocument();
  });

  it('escolher um dos próximos horários abre a conferência e só então leva aos dados', async () => {
    // Arrange
    const user = userEvent.setup();
    slotsByDate.set('2026-12-15', {
      slots: [
        { startsAt: '2026-12-15T16:15:00.000Z', professionalIds: [RAFAEL] },
        { startsAt: '2026-12-15T16:30:00.000Z', professionalIds: [RAFAEL] },
      ],
    });

    renderRoute(<HomePage />);
    const card = await screen.findByRole('region', { name: 'Próximos horários' });
    expect(await within(card).findByText('Hoje')).toBeInTheDocument();

    // Act
    await user.click(await within(card).findByRole('button', { name: '13:15, Rafael' }));

    // Assert
    const dialog = screen.getByRole('dialog', { name: 'Confira seu horário' });
    expect(within(dialog).getByText('Terça, 15 de dezembro')).toBeInTheDocument();
    expect(within(dialog).getByText('13:15–13:55')).toBeInTheDocument();
    expect(within(dialog).getByText('R$ 45')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Continuar' })).toHaveAttribute(
      'href',
      `/agendar/dados?servicos=${CUT}&profissional=${RAFAEL}&data=2026-12-15&hora=2026-12-15T16%3A15%3A00.000Z`,
    );
    expect(within(dialog).getByRole('link', { name: 'Continuar' })).toHaveFocus();
    const search = `?servicos=${CUT}&profissional=${RAFAEL}&data=2026-12-15&hora=2026-12-15T16%3A15%3A00.000Z`;
    expect(within(dialog).getByRole('link', { name: 'Alterar horário' })).toHaveAttribute(
      'href',
      `/agendar/horario${search}`,
    );
    expect(within(dialog).getByRole('link', { name: 'Escolher outro horário' })).toHaveAttribute(
      'href',
      `/agendar/horario${search}`,
    );
    expect(within(dialog).getByRole('link', { name: 'Alterar profissional' })).toHaveAttribute(
      'href',
      `/agendar/profissional${search}`,
    );
    expect(within(dialog).getByRole('link', { name: 'Alterar serviço' })).toHaveAttribute(
      'href',
      `/agendar/servicos${search}`,
    );
    expect(within(dialog).getByRole('link', { name: /Adicionar outro serviço/ })).toHaveAttribute(
      'href',
      `/agendar/servicos${search}`,
    );

    // Act
    await user.keyboard('{Escape}');

    // Assert
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(card).getByRole('button', { name: '13:15, Rafael' })).toHaveFocus();
  });

  it('trocar o serviço busca os horários dele e procura nos dias seguintes', async () => {
    // Arrange
    const user = userEvent.setup();
    server.use(
      http.get(`${API_URL}/public/slots`, ({ request }) => {
        const url = new URL(request.url);
        const isBeard = url.searchParams.get('serviceIds') === BEARD;
        const date = url.searchParams.get('date');
        return HttpResponse.json(
          isBeard && date === '2026-12-17'
            ? { slots: [{ startsAt: '2026-12-17T12:00:00.000Z', professionalIds: [RAFAEL] }] }
            : { slots: [] },
        );
      }),
    );
    renderRoute(<HomePage />);
    const card = await screen.findByRole('region', { name: 'Próximos horários' });

    // Act
    await user.click(await within(card).findByRole('button', { name: 'Barba' }));

    // Assert
    expect(await within(card).findByRole('button', { name: '09:00, Rafael' })).toBeInTheDocument();
    expect(within(card).getByText('Quinta, 17 de dezembro')).toBeInTheDocument();
  });

  it('avisa quando não há horário nos próximos dias', async () => {
    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByText('Nenhum horário livre nos próximos 7 dias.')).toBeInTheDocument();
  });

  it('mostra endereço, como chegar e WhatsApp, destaca hoje e esconde contatos ausentes', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/public/business`, () =>
        HttpResponse.json({ ...business, contacts: { whatsapp: '+5511987654321', instagram: null } }),
      ),
    );

    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByRole('link', { name: 'Como chegar' })).toHaveAttribute(
      'href',
      expect.stringContaining('Rua%20A%2C%2010'),
    );
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/5511987654321',
    );
    expect(screen.queryByRole('link', { name: 'Instagram' })).not.toBeInTheDocument();
    expect(screen.getByText('Terça (hoje)')).toBeInTheDocument();
    expect(screen.getAllByText('Fechado').length).toBeGreaterThan(0);
  });

  it('mostra as fotos configuradas do estabelecimento e nenhuma quando não há', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/public/business`, () =>
        HttpResponse.json({
          ...business,
          images: { hero: '/demo/hero.jpg', services: null, place: '/demo/place.jpg' },
        }),
      ),
    );

    // Act
    const { container } = renderRoute(<HomePage />);

    // Assert
    await screen.findByText('Aberto agora, fecha às 19:00');
    const sources = [...container.querySelectorAll('img')]
      .map((image) => image.getAttribute('src'))
      .filter((src) => src?.startsWith('/demo/'));
    expect(sources).toEqual(['/demo/hero.jpg', '/demo/place.jpg']);
  });

  it('mostra uma mensagem quando a API não responde', async () => {
    // Arrange
    server.use(http.get(`${API_URL}/public/services`, () => HttpResponse.error()));

    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão com a barbearia');
  });

  it('mostra os trabalhos com filtro por estilo, só com os estilos que existem', async () => {
    // Arrange
    const user = userEvent.setup();
    renderRoute(<HomePage />);
    const section = await screen.findByRole('region', { name: 'Trabalhos' });
    const filters = within(section).getByRole('group', { name: 'Filtrar por estilo' });
    expect(
      within(filters)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Todos', 'Degradê', 'Barba', 'Social']);
    expect(within(section).getAllByRole('listitem')).toHaveLength(4);

    // Act
    await user.click(within(filters).getByRole('button', { name: 'Degradê' }));

    // Assert
    expect(within(filters).getByRole('button', { name: 'Degradê' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(section).getAllByRole('listitem')).toHaveLength(2);
    expect(within(section).getByRole('button', { name: /Degradê baixo/ })).toBeInTheDocument();
  });

  it('amplia a foto, navega com as setas e devolve o foco ao fechar', async () => {
    // Arrange
    const user = userEvent.setup();
    renderRoute(<HomePage />);
    const section = await screen.findByRole('region', { name: 'Trabalhos' });
    const first = within(section).getByRole('button', { name: /Degradê alto/ });

    // Act
    await user.click(first);

    // Assert
    const viewer = screen.getByRole('dialog', { name: 'Degradê alto' });
    expect(within(viewer).getByText(/1 de 4/)).toBeInTheDocument();
    expect(within(viewer).getByRole('link', { name: 'Agendar com Rafael' })).toHaveAttribute(
      'href',
      `/agendar/servicos?profissional=${RAFAEL}`,
    );

    // Act
    await user.keyboard('{ArrowRight}');

    // Assert
    expect(screen.getByRole('dialog', { name: 'Barba alinhada' })).toBeInTheDocument();

    // Act
    await user.keyboard('{ArrowLeft}{ArrowLeft}');

    // Assert
    const social = screen.getByRole('dialog', { name: 'Corte social' });
    expect(within(social).queryByRole('link', { name: /Agendar com/ })).not.toBeInTheDocument();

    // Act
    await user.keyboard('{Escape}');

    // Assert
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(first).toHaveFocus();
  });

  it('mostra especialidade, tempo de profissão e Instagram na equipe e filtra os trabalhos de cada um', async () => {
    // Arrange
    const user = userEvent.setup();
    renderRoute(<HomePage />);
    const team = await screen.findByRole('region', { name: 'Equipe' });
    const rafael = await within(team).findByRole('article', { name: 'Rafael' });
    expect(rafael).toHaveTextContent('Degradê e navalhado');
    expect(rafael).toHaveTextContent('12 anos de profissão');
    expect(within(rafael).getByRole('link', { name: 'Instagram de Rafael' })).toHaveAttribute(
      'href',
      'https://instagram.com/rafael.barber',
    );
    expect(within(rafael).getByRole('link', { name: 'Agendar com Rafael' })).toHaveAttribute(
      'href',
      `/agendar/servicos?profissional=${RAFAEL}`,
    );
    const diego = within(team).getByRole('article', { name: 'Diego' });
    expect(within(diego).queryByRole('link', { name: /Instagram/ })).not.toBeInTheDocument();
    expect(diego).not.toHaveTextContent('profissão');

    // Act
    await user.click(within(rafael).getByRole('button', { name: 'Ver trabalhos (2)' }));

    // Assert
    const section = screen.getByRole('region', { name: 'Trabalhos' });
    expect(within(section).getAllByRole('listitem')).toHaveLength(2);
    expect(
      within(section).getByRole('button', { name: 'Trabalhos de Rafael, limpar filtro' }),
    ).toBeInTheDocument();

    // Act
    await user.click(within(section).getByRole('button', { name: 'Trabalhos de Rafael, limpar filtro' }));

    // Assert
    expect(within(section).getAllByRole('listitem')).toHaveLength(4);
  });

  it('esconde a seção de trabalhos sem fotos', async () => {
    // Arrange
    server.use(http.get(`${API_URL}/public/gallery`, () => HttpResponse.json({ photos: [] })));

    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByRole('region', { name: 'Equipe' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Trabalhos' })).not.toBeInTheDocument();
  });

  it('agrupa os serviços por categoria, com inclusos, destaque e a economia do combo', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/public/services`, () =>
        HttpResponse.json({ services: [...services.services, COMBO_SERVICE] }),
      ),
    );

    // Act
    renderRoute(<HomePage />);

    // Assert
    const section = await screen.findByRole('region', { name: 'Serviços' });
    await within(section).findByText('Corte + barba');
    expect(
      within(section)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['Cabelo', 'Barba', 'Combos']);
    const cut = within(section).getByRole('article', { name: 'Corte' });
    expect(cut).toHaveTextContent('Mais pedido');
    expect(within(cut).getByRole('list', { name: 'Incluso' })).toHaveTextContent('LavagemFinalização');
    const combo = within(section).getByRole('article', { name: 'Corte + barba' });
    expect(combo).toHaveTextContent('Inclui corte e barba');
    expect(combo).toHaveTextContent('R$ 10 a menos que separado');
    expect(within(section).getByRole('article', { name: 'Barba' })).not.toHaveTextContent('a menos');
  });

  it('tem um índice das categorias de serviço com o menor preço de cada uma', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/public/services`, () =>
        HttpResponse.json({ services: [...services.services, COMBO_SERVICE] }),
      ),
    );

    // Act
    renderRoute(<HomePage />);

    // Assert
    const section = await screen.findByRole('region', { name: 'Serviços' });
    const index = await within(section).findByRole('navigation', { name: 'Categorias de serviço' });
    const links = within(index).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Cabeloa partir de R$ 45',
      'Barbaa partir de R$ 35',
      'Combosa partir de R$ 70',
    ]);
    const target = links[2]?.getAttribute('href')?.slice(1) ?? '';
    expect(section.querySelector(`[id="${target}"]`)).toHaveTextContent('Corte + barba');
  });

  it('mostra mapa, rotas, referência, pagamento, comodidades e combinados', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/public/business`, () =>
        HttpResponse.json({
          ...business,
          location: {
            reference: 'Ao lado da padaria',
            parking: 'Vagas na rua',
            latitude: -23.55,
            longitude: -46.63,
          },
          paymentMethods: ['pix', 'cash'],
          amenities: ['wifi', 'coffee'],
          booking: { ...business.booking, lateToleranceMin: 10 },
        }),
      ),
    );

    // Act
    renderRoute(<HomePage />);

    // Assert
    const footer = await screen.findByRole('contentinfo');
    const map = await within(footer).findByTitle('Mapa: Rua A, 10, São Paulo');
    expect(map.getAttribute('src')).toContain('marker=-23.55%2C-46.63');
    expect(within(footer).getByRole('link', { name: 'Como chegar' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=-23.55%2C-46.63',
    );
    expect(within(footer).getByRole('link', { name: 'Waze' })).toHaveAttribute(
      'href',
      'https://waze.com/ul?ll=-23.55%2C-46.63&navigate=yes',
    );
    expect(footer).toHaveTextContent('Ao lado da padaria');
    expect(footer).toHaveTextContent('Vagas na rua');
    expect(
      within(within(footer).getByRole('list', { name: 'Formas de pagamento' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Pix', 'Dinheiro']);
    expect(
      within(within(footer).getByRole('list', { name: 'Comodidades' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Wi-Fi', 'Café']);
    expect(footer).toHaveTextContent('Tolerância de 10 min de atraso');
    expect(footer).toHaveTextContent('Remarque ou cancele até 2 h antes, pelo link do agendamento');
  });

  it('sem coordenadas, pagamento e comodidades esconde mapa, Waze e esses blocos', async () => {
    // Act
    renderRoute(<HomePage />);

    // Assert
    const footer = await screen.findByRole('contentinfo');
    expect(await within(footer).findByRole('link', { name: 'Como chegar' })).toBeInTheDocument();
    expect(within(footer).queryByTitle(/Mapa/)).not.toBeInTheDocument();
    expect(within(footer).queryByRole('link', { name: 'Waze' })).not.toBeInTheDocument();
    expect(within(footer).queryByRole('list', { name: 'Formas de pagamento' })).not.toBeInTheDocument();
    expect(within(footer).queryByRole('list', { name: 'Comodidades' })).not.toBeInTheDocument();
    expect(footer).not.toHaveTextContent('Tolerância');
    expect(footer).toHaveTextContent('Remarque ou cancele até 2 h antes');
  });

  it('mostra as perguntas frequentes fechadas, abre ao clicar e oferece o WhatsApp', async () => {
    // Arrange
    const user = userEvent.setup();
    renderRoute(<HomePage />);
    const section = await screen.findByRole('region', { name: 'Perguntas frequentes' });
    const question = await within(section).findByText('Preciso chegar antes?');
    const answer = within(section).getByText('Cinco minutos antes.');
    expect(answer).not.toBeVisible();

    // Act
    await user.click(question);

    // Assert
    expect(answer).toBeVisible();
    expect(within(section).getByRole('link', { name: 'Fale no WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/5511987654321',
    );
  });

  it('esconde as perguntas frequentes sem perguntas', async () => {
    // Arrange
    server.use(http.get(`${API_URL}/public/faq`, () => HttpResponse.json({ items: [] })));

    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(await screen.findByRole('region', { name: 'Trabalhos' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Perguntas frequentes' })).not.toBeInTheDocument();
  });

  it('mostra a nota do Google no topo, com link para as avaliações', async () => {
    // Arrange
    server.use(
      http.get(`${API_URL}/public/business`, () =>
        HttpResponse.json({ ...business, reviews: { rating: 4.9, count: 312, url: 'https://g.page/r/x' } }),
      ),
    );

    // Act
    renderRoute(<HomePage />);

    // Assert
    expect(
      await screen.findByRole('link', { name: 'Nota 4,9 de 5, 312 avaliações no Google' }),
    ).toHaveAttribute('href', 'https://g.page/r/x');
  });

  it('sem nota não mostra avaliações', async () => {
    // Act
    renderRoute(<HomePage />);

    // Assert
    await screen.findByText('Aberto agora, fecha às 19:00');
    expect(screen.queryByText(/avaliações no Google/)).not.toBeInTheDocument();
  });

  it('oferece todos os serviços nos próximos horários', async () => {
    // Arrange
    const extra = ['Sobrancelha', 'Pigmentação', 'Hidratação', 'Luzes'].map((name, index) => ({
      ...services.services[0],
      id: `c0000000-0000-4000-8000-00000000010${index}`,
      name,
    }));
    server.use(
      http.get(`${API_URL}/public/services`, () =>
        HttpResponse.json({ services: [...services.services, ...extra, COMBO_SERVICE] }),
      ),
    );

    // Act
    renderRoute(<HomePage />);

    // Assert
    const card = await screen.findByRole('region', { name: 'Próximos horários' });
    const filters = await within(card).findByRole('group', { name: 'Serviço' });
    await within(filters).findByRole('button', { name: 'Corte + barba' });
    expect(within(filters).getAllByRole('button')).toHaveLength(7);
  });
});
