import { expect, test, type Page } from '@playwright/test';
import { checkLayout } from './support';

/** Id do primeiro serviço do seed, lido da API do E2E. */
async function firstServiceId(page: Page): Promise<string> {
  const response = await page.request.get('http://localhost:3100/public/services');
  const body = (await response.json()) as { services: { id: string }[] };
  return body.services[0]?.id ?? '';
}

/** Abre a sessão do admin de demonstração pelo mesmo endereço do site, para o cookie valer nas páginas. */
async function loginAsAdmin(page: Page): Promise<void> {
  const response = await page.request.post('/api/admin/auth/login', {
    data: { email: 'admin@demo.local', password: 'demo-admin-123' },
    headers: { origin: new URL(test.info().project.use.baseURL ?? '').origin },
  });
  expect(response.ok()).toBe(true);
}

const WIDTHS = [360, 768, 1440] as const;
const PAGES = [
  {
    name: 'home',
    path: '/',
    ready: (page: Page) =>
      expect(
        page
          .getByRole('region', { name: 'Próximos horários' })
          .getByRole('listitem')
          .first()
          .or(page.getByText(/Nenhum horário livre/)),
      ).toBeVisible(),
  },
  {
    name: 'servicos',
    path: '/agendar/servicos',
    ready: (page: Page) => expect(page.getByRole('checkbox').first()).toBeAttached(),
  },
  {
    name: 'profissional',
    path: '/agendar/profissional?servicos=__CUT__',
    ready: (page: Page) => expect(page.getByRole('link', { name: /Rafael/ })).toBeVisible(),
  },
  {
    name: 'horario',
    path: '/agendar/horario?servicos=__CUT__&profissional=any',
    ready: (page: Page) =>
      expect(page.getByRole('group', { name: 'Dias' }).getByRole('button').first()).toBeVisible(),
  },
  {
    name: 'painel-entrar',
    path: '/painel/entrar',
    ready: (page: Page) => expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible(),
  },
  {
    name: 'painel',
    path: '/painel',
    login: true,
    ready: (page: Page) =>
      expect(
        page
          .getByRole('region', { name: 'Agenda por profissional' })
          .or(page.getByRole('region', { name: 'Agenda em lista' }))
          .locator('visible=true'),
      ).toBeVisible(),
  },
  {
    name: 'painel-folgas',
    path: '/painel/folgas',
    login: true,
    ready: (page: Page) =>
      expect(page.getByRole('heading', { level: 1, name: 'Folgas e bloqueios' })).toBeVisible(),
  },
  {
    name: 'painel-horarios',
    path: '/painel/horarios',
    login: true,
    ready: (page: Page) => expect(page.getByRole('group', { name: 'Terça' })).toBeVisible(),
  },
  {
    name: 'painel-mais',
    path: '/painel/mais',
    login: true,
    ready: (page: Page) =>
      expect(page.getByRole('heading', { level: 1, name: 'Catálogo e configurações' })).toBeVisible(),
  },
  {
    name: 'painel-servicos',
    path: '/painel/servicos',
    login: true,
    ready: (page: Page) => expect(page.getByRole('button', { name: /^Editar / }).first()).toBeVisible(),
  },
  {
    name: 'painel-profissionais',
    path: '/painel/profissionais',
    login: true,
    ready: (page: Page) => expect(page.getByRole('button', { name: /^Editar / }).first()).toBeVisible(),
  },
  {
    name: 'painel-equipe',
    path: '/painel/equipe',
    login: true,
    ready: (page: Page) => expect(page.getByRole('button', { name: 'Nova senha' }).first()).toBeVisible(),
  },
  {
    name: 'painel-perguntas',
    path: '/painel/perguntas',
    login: true,
    ready: (page: Page) => expect(page.getByRole('button', { name: 'Nova pergunta' })).toBeVisible(),
  },
  {
    name: 'painel-galeria',
    path: '/painel/galeria',
    login: true,
    ready: (page: Page) => expect(page.getByLabel('Estilo da próxima foto')).toBeVisible(),
  },
  {
    name: 'painel-configuracoes',
    path: '/painel/configuracoes',
    login: true,
    ready: (page: Page) => expect(page.getByLabel('Nome da barbearia')).toBeVisible(),
  },
  {
    name: '404',
    path: '/nao-existe',
    ready: (page: Page) => expect(page.getByRole('heading', { level: 1 })).toBeVisible(),
  },
];

for (const width of WIDTHS) {
  for (const target of PAGES) {
    test(`${target.name} em ${width}px não rola na horizontal e passa no axe`, async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });

      // Act
      const cut = await firstServiceId(page);
      if ('login' in target && target.login) await loginAsAdmin(page);
      await page.goto(target.path.replace('__CUT__', cut));
      await target.ready(page);

      // Assert
      await checkLayout(page, `${target.name}-${width}`);
    });
  }
}

test('home mostra horários reais e o atalho abre o passo de dados', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 });

  // Act
  await page.goto('/');

  // Assert
  await expect(page.getByRole('heading', { level: 1 })).toContainText('hora marcada');
  const slots = page
    .getByRole('region', { name: 'Próximos horários' })
    .getByRole('listitem')
    .getByRole('button');
  await slots.first().click();
  const dialog = page.getByRole('dialog', { name: 'Confira seu horário' });
  await expect(dialog).toBeVisible();
  await checkLayout(page, 'home-conferencia-390');
  await dialog.getByRole('link', { name: 'Continuar' }).click();
  await expect(page).toHaveURL(/\/agendar\/dados\?servicos=.+&profissional=.+&data=\d{4}-\d{2}-\d{2}&hora=/);
  await expect(page.getByRole('heading', { name: 'Seus dados' })).toBeVisible();
});
