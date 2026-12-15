import { expect, test, type Page } from '@playwright/test';

const ADMIN = { email: 'admin@demo.local', password: 'demo-admin-123' };
const VIEWPORTS = [
  { name: 'celular', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
] as const;

/** Cartão visível de um cliente na agenda (lista no celular, colunas no desktop). */
function card(page: Page, name: string | RegExp) {
  return page
    .getByRole('button', { name: typeof name === 'string' ? new RegExp(name) : name })
    .locator('visible=true');
}

/**
 * Avança os dias do formulário até achar horário livre e escolhe o último do dia (o E2E do site público,
 * que roda em paralelo, agenda o primeiro).
 */
async function pickFirstFreeSlot(page: Page): Promise<void> {
  const dialog = page.getByRole('dialog', { name: 'Novo agendamento' });
  const slots = dialog.getByRole('button', { name: /^\d{2}:\d{2}$/ });
  for (let attempt = 0; attempt < 7; attempt += 1) {
    await expect(slots.first().or(dialog.getByText('Nenhum horário livre neste dia.'))).toBeVisible();
    if (await slots.first().isVisible()) break;
    await dialog.getByRole('button', { name: 'Próximo dia' }).click();
  }
  await slots.last().click();
}

for (const viewport of VIEWPORTS) {
  test(`painel no ${viewport.name}: entra, marca concluído e cria um agendamento`, async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const customer = `Cliente do painel ${viewport.name}`;

    // Act: login com retorno para o painel
    await page.goto('/painel');
    await expect(page).toHaveURL(/\/painel\/entrar\?voltar=%2Fpainel$/);
    await page.getByLabel('E-mail').fill(ADMIN.email);
    await page.getByLabel('Senha').fill(ADMIN.password);
    await page.getByRole('button', { name: 'Entrar' }).click();

    // Assert
    await expect(page).toHaveURL(/\/painel$/);

    // Act: atendimento em andamento marcado como concluído
    await card(page, `Cliente em atendimento ${viewport.name}`).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Concluído' }).click();

    // Assert
    await expect(
      page.getByRole('status').filter({ hasText: 'Atendimento marcado como concluído.' }),
    ).toBeVisible();
    await expect(card(page, `Cliente em atendimento ${viewport.name}`)).toContainText('Concluído');

    // Act: novo agendamento pela equipe
    await page.getByRole('button', { name: 'Novo agendamento' }).click();
    const dialog = page.getByRole('dialog', { name: 'Novo agendamento' });
    await dialog.getByRole('checkbox', { name: /^Corte R\$/ }).check();
    await dialog.getByLabel('Profissional').selectOption({ index: 1 });
    await pickFirstFreeSlot(page);
    await dialog.getByLabel('Nome do cliente').fill(customer);
    await dialog.getByLabel('WhatsApp').fill(viewport.name === 'celular' ? '11987651001' : '11987651002');
    await dialog.getByRole('button', { name: 'Agendar' }).click();

    // Assert
    await expect(page.getByRole('status').filter({ hasText: 'Agendamento criado.' })).toBeVisible();
    await expect(card(page, customer)).toBeVisible();
  });
}

test('sair encerra a sessão e protege o painel de novo', async ({ page }) => {
  // Arrange
  await page.goto('/painel/entrar');
  await page.getByLabel('E-mail').fill(ADMIN.email);
  await page.getByLabel('Senha').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/painel$/);

  // Act
  await page.getByRole('button', { name: 'Sair' }).click();
  await page.goto('/painel');

  // Assert
  await expect(page).toHaveURL(/\/painel\/entrar/);
});
