import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const ADMIN = { email: 'admin@demo.local', password: 'demo-admin-123' };
const PHOTO = fileURLToPath(new URL('../public/demo/hero.jpg', import.meta.url));
const IMAGE_URL = /^\/api\/public\/images\/[0-9a-f]{64}\.webp$/;

/** Entra no painel pela tela de login e espera chegar no caminho pedido. */
async function login(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.getByLabel('E-mail').fill(ADMIN.email);
  await page.getByLabel('Senha').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
}

/** Foto pública do profissional com o nome informado. */
async function publicPhoto(page: Page, name: string): Promise<string | null | undefined> {
  const body = (await (await page.request.get('/api/public/professionals')).json()) as {
    professionals: { name: string; photoUrl: string | null }[];
  };
  return body.professionals.find((person) => person.name === name)?.photoUrl;
}

test('celular: envia a foto do profissional pelo painel e ela aparece no site', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await login(page, '/painel/profissionais');
  await page.getByRole('button', { name: 'Editar Diego' }).click();
  const dialog = page.getByRole('dialog', { name: 'Editar profissional' });

  // Act
  await dialog.getByLabel('Trocar foto').setInputFiles(PHOTO);
  const preview = dialog.getByRole('img', { name: 'Prévia do recorte' });
  await preview.focus();
  await preview.press('+');
  await preview.press('ArrowRight');
  await dialog.getByRole('button', { name: 'Usar esta foto' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Foto enviada.');

  // Assert
  await expect.poll(() => publicPhoto(page, 'Diego')).toMatch(IMAGE_URL);
  const url = (await publicPhoto(page, 'Diego')) ?? '';
  const image = await page.request.get(url);
  expect(image.headers()['content-type']).toBe('image/webp');
  expect(image.headers()['cache-control']).toContain('immutable');
  await page.goto('/');
  const onSite = page.locator(`img[src="${url}"]`).first();
  await onSite.scrollIntoViewIfNeeded();
  await expect(onSite).toBeVisible();
  expect(await onSite.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
});
