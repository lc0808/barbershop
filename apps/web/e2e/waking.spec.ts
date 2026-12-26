import { expect, test } from '@playwright/test';
import { checkLayout } from './support';

const NOTICE = /O servidor estava em repouso/;

for (const width of [360, 768, 1440]) {
  test(`avisa que o servidor está acordando em ${width}px e some quando ele responde`, async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    let wake = () => {};
    const awake = new Promise<void>((resolve) => (wake = resolve));
    await page.route('**/api/public/**', async (route) => {
      await awake;
      await route.continue();
    });

    // Act
    await page.goto('/');

    // Assert
    await expect(page.getByText(NOTICE)).toBeVisible();
    await checkLayout(page, `home-acordando-${width}`);
    wake();
    await expect(page.getByText(NOTICE)).toBeHidden();
    await expect(page.getByRole('link', { name: 'Agendar Corte', exact: true })).toBeVisible();
  });
}
