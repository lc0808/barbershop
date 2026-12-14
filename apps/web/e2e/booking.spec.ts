import { expect, test, type Page } from '@playwright/test';
import { checkLayout } from './support';

const API = 'http://localhost:3100';
const VIEWPORTS = [
  { name: 'celular', width: 390, height: 844 },
  { name: 'celular pequeno', width: 360, height: 740 },
  { name: 'desktop', width: 1440, height: 900 },
] as const;

const TIME_TITLE = /horário/;

/** Resumo visível do fluxo: painel lateral no desktop, barra inferior no celular. */
function summary(page: Page) {
  return page.locator('aside[aria-label="Resumo"], section[aria-label="Resumo"]').locator('visible=true');
}

/** Celular válido e diferente por teste, para não esbarrar no limite de 2 agendamentos por telefone. */
function phoneFor(seed: number): string {
  return `1198${String(7_000_000 + seed).padStart(7, '0')}`;
}

/** Lista de horários da tela; se o dia aberto não tiver vaga, segue o atalho para o próximo dia com vaga. */
async function slotList(page: Page) {
  const empty = page.getByRole('button', { name: /^Ver / });
  await expect(page.getByRole('group', { name: 'Dias' }).getByRole('button').first()).toBeVisible();
  const slots = page.getByRole('main').getByRole('region').first().getByRole('button');
  await expect(slots.first().or(empty)).toBeVisible();
  if (await empty.isVisible()) await empty.click();
  await expect(slots.first()).toBeVisible();
  return slots;
}

/** Percorre os passos 1 a 3 até o passo de dados, escolhendo Corte, qualquer profissional e o primeiro horário livre. */
async function goToDetails(page: Page): Promise<string> {
  await page.goto('/');
  await page.getByRole('main').getByRole('link', { name: 'Agendar horário' }).click();
  await page.locator('label', { has: page.getByRole('checkbox', { name: /^Corte(?! \+)/ }) }).click();
  await expect(page.getByRole('checkbox', { name: /^Corte(?! \+)/ })).toBeChecked();
  await summary(page).getByRole('link', { name: 'Continuar' }).click();
  await page.getByRole('link', { name: /Qualquer profissional/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: TIME_TITLE })).toBeVisible();
  const firstSlot = (await slotList(page)).first();
  const time = (await firstSlot.textContent()) ?? '';
  await firstSlot.click();
  await summary(page).getByRole('link', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Seus dados' })).toBeVisible();
  return time;
}

/** Preenche nome e celular e confirma. */
async function confirm(page: Page, phone: string) {
  await page.getByLabel('Nome').fill('Cliente Teste');
  await page.getByLabel('WhatsApp').pressSequentially(phone);
  await summary(page).getByRole('button', { name: 'Confirmar agendamento' }).click();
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
      await expect(page.getByRole('heading', { name: 'Horário confirmado' })).toBeVisible();
      await expect(page.getByText(new RegExp(`, ${time}$`))).toBeVisible();
      await expect(page.getByText(/^Código do agendamento: [0-9A-F]{4}$/)).toBeVisible();
      await expect(page.getByRole('link', { name: 'Adicionar à agenda' })).toHaveAttribute('href', /\/ics$/);
      await checkLayout(page, `senha-${viewport.width}`);

      // Act
      await page.getByRole('link', { name: 'Remarcar' }).click();
      const slots = await slotList(page);
      await checkLayout(page, `remarcar-${viewport.width}`);
      const newTime = (await slots.last().textContent()) ?? '';
      await slots.last().click();
      await summary(page).getByRole('button', { name: 'Confirmar novo horário' }).click();

      // Assert
      await expect(page.getByRole('heading', { name: 'Seu agendamento' })).toBeVisible();
      await expect(page.getByText(new RegExp(`, ${newTime}$`))).toBeVisible();

      // Act
      await page.reload();
      await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
      await page.getByRole('button', { name: 'Cancelar horário' }).click();

      // Assert
      await expect(page.getByRole('heading', { name: 'Agendamento cancelado' })).toBeVisible();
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
      await expect(page.getByRole('heading', { level: 1, name: TIME_TITLE })).toBeVisible();
      await expect(page.getByRole('alert')).toContainText(
        /reservado por outra pessoa|não está mais disponível/,
      );
      await (await slotList(page)).first().click();
      await summary(page).getByRole('link', { name: 'Continuar' }).click();
      await expect(page.getByLabel('Nome')).toHaveValue('Cliente Teste');
      await expect(page.getByLabel('WhatsApp')).toHaveValue(/^\(11\) 98/);
    });
  });
}
