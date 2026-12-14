import { expect, test, type Page } from '@playwright/test';
import { checkLayout } from './support';

const API = 'http://localhost:3100';
const VIEWPORTS = [
  { name: 'celular', width: 390, height: 844 },
  { name: 'celular pequeno', width: 360, height: 740 },
  { name: 'desktop', width: 1440, height: 900 },
] as const;

/** Celular válido e diferente por teste, para não esbarrar no limite de 2 agendamentos por telefone. */
function phoneFor(seed: number): string {
  return `1198${String(7_000_000 + seed).padStart(7, '0')}`;
}

/** Lista de horários da tela; se o dia aberto não tiver vaga, segue o atalho para o próximo dia com vaga. */
async function slotList(page: Page, role: 'link' | 'button') {
  const empty = page.getByRole('button', { name: /^Ver / });
  const slots = page.getByRole('main').getByRole('list').first().getByRole(role);
  await expect(slots.first().or(empty)).toBeVisible();
  if (await empty.isVisible()) await empty.click();
  await expect(slots.first()).toBeVisible();
  return slots;
}

/** Percorre os passos 1 a 3 até o passo de dados, escolhendo Corte, qualquer barbeiro e o primeiro horário livre. */
async function goToDetails(page: Page): Promise<string> {
  await page.goto('/');
  await page.getByRole('link', { name: 'Pegar senha →' }).click();
  await page.locator('label', { has: page.getByRole('checkbox', { name: /Corte/ }) }).click();
  await expect(page.getByRole('checkbox', { name: /Corte/ })).toBeChecked();
  await page
    .getByRole('region', { name: 'Resumo' })
    .getByRole('link', { name: /Continuar/ })
    .click();
  await page.getByRole('link', { name: /Qualquer barbeiro/ }).click();
  await expect(page.getByRole('heading', { name: 'Quando?' })).toBeVisible();
  const firstSlot = (await slotList(page, 'link')).first();
  const time = (await firstSlot.textContent()) ?? '';
  await firstSlot.click();
  await expect(page.getByRole('heading', { name: 'Quase lá.' })).toBeVisible();
  return time;
}

/** Preenche nome e celular e confirma. */
async function confirm(page: Page, phone: string) {
  await page.getByLabel('Seu nome').fill('Cliente Teste');
  await page.getByLabel('WhatsApp').pressSequentially(phone);
  await page.getByRole('button', { name: /Confirmar horário/ }).click();
}

for (const [index, viewport] of VIEWPORTS.entries()) {
  test.describe(`no ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('agenda do início ao fim, remarca e cancela pelo link', async ({ page }) => {
      // Arrange / Act
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const time = await goToDetails(page);
      await checkLayout(page, `dados-${viewport.width}`);
      await confirm(page, phoneFor(index * 10 + 1));

      // Assert
      await expect(page.getByRole('heading', { name: 'Tá marcado.' })).toBeVisible();
      await expect(page.getByText(time, { exact: true })).toBeVisible();
      await expect(page.getByText(/^Nº [0-9A-F]{4}$/)).toBeVisible();
      await expect(page.getByRole('link', { name: 'Salvar na agenda' })).toHaveAttribute('href', /\/ics$/);
      await checkLayout(page, `senha-${viewport.width}`);

      // Act
      await page.getByRole('link', { name: 'Remarcar' }).click();
      const slots = await slotList(page, 'button');
      await checkLayout(page, `remarcar-${viewport.width}`);
      const newTime = (await slots.last().textContent()) ?? '';
      await slots.last().click();
      await page.getByRole('button', { name: /Remarcar para/ }).click();

      // Assert
      await expect(page.getByRole('heading', { name: 'Seu horário.' })).toBeVisible();
      await expect(page.getByText(newTime, { exact: true })).toBeVisible();

      // Act
      await page.reload();
      await page.getByRole('button', { name: 'Cancelar horário' }).click();
      await page.getByRole('button', { name: 'Sim, cancelar' }).click();

      // Assert
      await expect(page.getByRole('heading', { name: 'Cancelado.' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Remarcar' })).toHaveCount(0);
      await checkLayout(page, `cancelado-${viewport.width}`);
    });

    test('horário tomado no meio do caminho volta ao passo 3 mantendo os dados', async ({
      page,
      request,
    }) => {
      // Arrange
      await goToDetails(page);
      const params = new URL(page.url()).searchParams;
      const professionals = (await (await request.get(`${API}/public/professionals`)).json()) as {
        professionals: { id: string; serviceIds: string[] }[];
      };
      const startsAt = params.get('hora') as string;
      const serviceIds = (params.get('servicos') as string).split(',');
      for (const [offset, professional] of professionals.professionals.entries()) {
        if (!serviceIds.every((id) => professional.serviceIds.includes(id))) continue;
        await request.post(`${API}/public/bookings`, {
          data: {
            serviceIds,
            professionalId: professional.id,
            startsAt,
            customer: { name: 'Outra Pessoa', phone: phoneFor(index * 10 + 5 + offset) },
          },
        });
      }

      // Act
      await confirm(page, phoneFor(index * 10 + 2));

      // Assert
      await expect(page.getByRole('heading', { name: 'Quando?' })).toBeVisible();
      await expect(page.getByRole('alert')).toContainText(
        /reservado por outra pessoa|não está mais disponível/,
      );
      await page.getByRole('main').getByRole('list').first().getByRole('link').first().click();
      await expect(page.getByLabel('Seu nome')).toHaveValue('Cliente Teste');
      await expect(page.getByLabel('WhatsApp')).toHaveValue(/^\(11\) 9 8/);
    });
  });
}
