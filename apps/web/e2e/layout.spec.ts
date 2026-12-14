import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const WIDTHS = [360, 768, 1440] as const;
const PAGES = [
  {
    name: 'home',
    path: '/',
    ready: (page: Page) => expect(page.getByRole('list', { name: 'Tabela de serviços' })).toBeVisible(),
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
      await page.goto(target.path);
      await target.ready(page);

      // Assert
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(
        axe.violations.flatMap((violation) =>
          violation.nodes.map(
            (node) => `${violation.id}: ${node.target.join(' ')} ${node.failureSummary ?? ''}`,
          ),
        ),
      ).toEqual([]);
      if (process.env.SCREENSHOT_DIR) {
        await page.screenshot({
          path: `${process.env.SCREENSHOT_DIR}/${target.name}-${width}.png`,
          fullPage: true,
        });
      }
    });
  }
}

test('home mostra horários reais e o atalho abre o passo de dados', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 });

  // Act
  await page.goto('/');

  // Assert
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Sai novo.');
  await expect(page.getByText('Rafael')).toBeVisible();
  const slots = page.getByRole('link', { name: /Qualquer barbeiro/ });
  await expect(slots.first()).toBeVisible();
  await expect(slots.first()).toHaveAttribute(
    'href',
    /\/agendar\/dados\?servicos=.+&profissional=any&data=\d{4}-\d{2}-\d{2}&hora=/,
  );
});
