import { expect, test, type Page } from '@playwright/test';
import { checkLayout } from './support';

const ADMIN = { email: 'admin@demo.local', password: 'demo-admin-123' };

/** Entra no painel pela tela de login e espera chegar no caminho pedido. */
async function login(page: Page, path: string, user = ADMIN): Promise<void> {
  await page.goto(path);
  await page.getByLabel('E-mail').fill(user.email);
  await page.getByLabel('Senha').fill(user.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
}

/** Nomes dos serviços ativos no site. */
async function publicServiceNames(page: Page): Promise<string[]> {
  const body = (await (await page.request.get('/api/public/services')).json()) as {
    services: { name: string }[];
  };
  return body.services.map((service) => service.name);
}

test('celular: as janelas do catálogo cabem em 360 px e passam no axe', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await login(page, '/painel/servicos');
  const dialogs = [
    { path: '/painel/servicos', open: 'Novo serviço', name: 'servico' },
    { path: '/painel/profissionais', open: 'Novo profissional', name: 'profissional' },
    { path: '/painel/equipe', open: 'Novo acesso', name: 'acesso' },
    { path: '/painel/perguntas', open: 'Nova pergunta', name: 'pergunta' },
  ];

  for (const dialog of dialogs) {
    // Act
    await page.goto(dialog.path);
    await page.getByRole('button', { name: dialog.open }).click();
    await expect(page.getByRole('dialog', { name: dialog.open })).toBeVisible();

    // Assert
    await checkLayout(page, `janela-${dialog.name}-360`);
  }
});

test('desktop: cria serviço que aparece no site e desativa em seguida', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 });
  await login(page, '/painel/servicos');

  // Act
  await page.getByRole('button', { name: 'Novo serviço' }).click();
  const dialog = page.getByRole('dialog', { name: 'Novo serviço' });
  await dialog.getByLabel('Nome').fill('Serviço do teste E2E');
  await dialog.getByLabel('Categoria').fill('Tratamentos');
  await dialog.getByLabel('Duração (min)').fill('25');
  await dialog.getByLabel('Preço (R$)').fill('33,50');
  await dialog.getByRole('checkbox', { name: 'Marina' }).check();
  await dialog.getByRole('button', { name: 'Salvar serviço' }).click();

  // Assert
  await expect(page.getByRole('status')).toHaveText('Serviço salvo.');
  const row = page.getByRole('listitem', { name: 'Serviço do teste E2E' });
  await expect(row).toContainText('25 min · R$ 33,50');
  expect(await publicServiceNames(page)).toContain('Serviço do teste E2E');
  await row.getByRole('button', { name: 'Editar Serviço do teste E2E' }).click();
  const edit = page.getByRole('dialog', { name: 'Editar serviço' });
  await edit.getByRole('checkbox', { name: 'Ativo (aparece no site)' }).uncheck();
  await edit.getByRole('button', { name: 'Salvar serviço' }).click();
  await expect(row).toContainText('Inativo');
  expect(await publicServiceNames(page)).not.toContain('Serviço do teste E2E');
});

test('desktop: profissional novo ganha acesso e entra com a senha provisória', async ({ page, browser }) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 });
  await login(page, '/painel/profissionais');
  await page.getByRole('button', { name: 'Novo profissional' }).click();
  const form = page.getByRole('dialog', { name: 'Novo profissional' });
  await form.getByLabel('Nome').fill('Teste E2E');
  await form.getByRole('button', { name: 'Salvar profissional' }).click();
  await expect(page.getByRole('status')).toContainText('Cadastro de Teste E2E feito.');
  await expect(page.getByRole('listitem', { name: 'Teste E2E' })).toContainText('Sem horários');

  // Act
  await page.goto('/painel/equipe');
  await page.getByRole('button', { name: 'Novo acesso' }).click();
  const access = page.getByRole('dialog', { name: 'Novo acesso' });
  await access.getByLabel('E-mail').fill('teste.e2e@demo.local');
  await access.getByRole('combobox').selectOption({ label: 'Teste E2E' });
  await access.getByRole('button', { name: 'Criar acesso' }).click();
  const password = await page.getByLabel('Senha de teste.e2e@demo.local').inputValue();
  await page.getByRole('button', { name: 'Pronto' }).click();
  const other = await browser.newPage();
  await login(other, '/painel', { email: 'teste.e2e@demo.local', password });

  // Assert
  await expect(other.getByRole('navigation', { name: 'Painel' }).getByRole('link')).toHaveText([
    'Agenda',
    'Folgas',
  ]);
  await page.goto('/painel/profissionais');
  await page.getByRole('button', { name: 'Editar Teste E2E' }).click();
  const edit = page.getByRole('dialog', { name: 'Editar profissional' });
  await edit.getByRole('checkbox', { name: 'Ativo (aparece no site e na agenda)' }).uncheck();
  await edit.getByRole('button', { name: 'Salvar profissional' }).click();
  await edit.getByRole('button', { name: 'Desativar mesmo assim' }).click();
  await expect(page.getByRole('listitem', { name: 'Teste E2E' })).toContainText('Acesso desativado');
  await other.reload();
  await expect(other).toHaveURL(/\/painel\/entrar/);
  await other.close();
});

test('desktop: configuração salva aparece no site', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 });
  await login(page, '/painel/configuracoes');
  const field = page.getByLabel('Estacionamento (opcional)');
  const original = await field.inputValue();

  // Act
  await field.fill('Estacionamento do teste E2E');
  await page.getByRole('button', { name: 'Salvar configurações' }).click();

  // Assert
  await expect(page.getByRole('status')).toHaveText('Configurações salvas.');
  const business = (await (await page.request.get('/api/public/business')).json()) as {
    location: { parking: string | null };
  };
  expect(business.location.parking).toBe('Estacionamento do teste E2E');
  await field.fill(original);
  await page.getByRole('button', { name: 'Salvar configurações' }).click();
  await expect(page.getByRole('status')).toHaveText('Configurações salvas.');
});
