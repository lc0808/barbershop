import { expect, test, type Page } from '@playwright/test';

const ADMIN = { email: 'admin@demo.local', password: 'demo-admin-123' };
const ORIGIN = { origin: 'http://localhost:5174' };
const DAY_MS = 86_400_000;
const SAO_PAULO_OFFSET_MS = 3 * 3_600_000;

/** Data local (São Paulo) daqui a `days` dias. */
function localDate(days: number): string {
  return new Date(Date.now() - SAO_PAULO_OFFSET_MS + days * DAY_MS).toISOString().slice(0, 10);
}

/** Próximo domingo local depois de amanhã. */
function nextSunday(): string {
  for (let days = 2; days < 9; days += 1) {
    const date = localDate(days);
    if (new Date(`${date}T12:00:00Z`).getUTCDay() === 0) return date;
  }
  throw new Error('sem domingo');
}

/** Entra no painel pela tela de login. */
async function login(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.getByLabel('E-mail').fill(ADMIN.email);
  await page.getByLabel('Senha').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
}

/** Id da Marina, a profissional que só este arquivo altera. */
async function marina(page: Page): Promise<string> {
  const body = (await (await page.request.get('/api/public/professionals')).json()) as {
    professionals: { id: string; name: string }[];
  };
  const found = body.professionals.find((person) => person.name === 'Marina');
  if (!found) throw new Error('Marina ausente no seed');
  return found.id;
}

test('celular: cria e exclui uma folga', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, '/painel/folgas');
  const day = localDate(20);

  // Act
  await page.getByRole('button', { name: 'Nova folga' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nova folga' });
  await dialog.getByLabel('Para quem').selectOption({ label: 'Marina' });
  await dialog.getByLabel('De').fill(day);
  await dialog.getByLabel('Até').fill(day);
  await dialog.getByLabel('Motivo (opcional)').fill('Curso de barbearia');
  await dialog.getByRole('button', { name: 'Salvar' }).click();

  // Assert
  await expect(page.getByRole('status')).toHaveText('Bloqueio criado.');
  const row = page
    .getByRole('list', { name: 'Próximos bloqueios' })
    .getByRole('listitem')
    .filter({ hasText: 'Curso de barbearia' });
  await expect(row).toContainText('Marina');
  await expect(row).toContainText('dia todo');

  // Act
  await row.getByRole('button', { name: 'Excluir bloqueio' }).click();
  await row.getByRole('button', { name: 'Sim, excluir' }).click();

  // Assert
  await expect(page.getByRole('status')).toHaveText('Bloqueio excluído.');
  await expect(page.getByText('Curso de barbearia')).toHaveCount(0);
});

test('desktop: folga no domingo com cliente marcado lista o afetado e cancela por ele', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, '/painel/horarios');
  const id = await marina(page);
  const sunday = nextSunday();
  const week = (await (await page.request.get(`/api/admin/professionals/${id}/hours`)).json()) as {
    days: { weekday: number; shifts: { start: string; end: string }[] }[];
  };
  const withSunday = week.days.map((day) =>
    day.weekday === 0 ? { weekday: 0, shifts: [{ start: '10:00', end: '12:00' }] } : day,
  );
  expect(
    (
      await page.request.put(`/api/admin/professionals/${id}/hours`, {
        headers: ORIGIN,
        data: { days: withSunday },
      })
    ).ok(),
  ).toBe(true);
  const services = (await (await page.request.get('/api/public/services')).json()) as {
    services: { id: string; professionalIds: string[] }[];
  };
  const service = services.services.find((item) => item.professionalIds.includes(id));
  const slots = (await (
    await page.request.get(`/api/admin/slots?date=${sunday}&serviceIds=${service?.id}&professionalId=${id}`)
  ).json()) as { slots: { startsAt: string }[] };
  const booked = await page.request.post('/api/admin/bookings', {
    headers: ORIGIN,
    data: {
      serviceIds: [service?.id],
      professionalId: id,
      startsAt: slots.slots[0]?.startsAt,
      customer: { name: 'Cliente de domingo', phone: '11987659911' },
    },
  });
  expect(booked.status()).toBe(201);
  await page.reload();

  // Act
  await page.getByLabel('Profissional').selectOption({ label: 'Marina' });
  await page.getByRole('group', { name: 'Domingo' }).getByRole('checkbox', { name: 'Folga' }).check();
  await page.getByRole('button', { name: 'Salvar horários' }).click();

  // Assert
  const preview = page.getByRole('dialog', { name: '1 agendamento fica fora do horário' });
  await expect(preview).toContainText('Cliente de domingo');

  // Act
  await preview.getByRole('button', { name: 'Salvar mesmo assim' }).click();

  // Assert
  await expect(page.getByRole('status')).toContainText('Horários salvos. 1 agendamento ficou fora');
  const affected = page.getByRole('region', { name: 'Agendamentos afetados' });
  await expect(affected).toContainText('Cliente de domingo');

  // Act
  await affected.getByRole('button', { name: 'Cancelar' }).click();
  await affected.getByRole('button', { name: 'Sim, cancelar' }).click();

  // Assert
  await expect(affected.getByText('Cancelado')).toBeVisible();
  await expect(
    page.getByRole('group', { name: 'Domingo' }).getByRole('checkbox', { name: 'Folga' }),
  ).toBeChecked();
});
