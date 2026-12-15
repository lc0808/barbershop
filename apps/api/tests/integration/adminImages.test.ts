import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';
import { ImageRepository } from '../../src/infra/db/ImageRepository.js';
import { ADMIN_EMAIL, ADMIN_PASSWORD, addStaff, StaffClient } from '../support/staff.js';
import { ANA } from '../support/scenario.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

const BOUNDARY = '----barbershop-teste';
const HOUR_MS = 3_600_000;

let ctx: TestApp;
let admin: StaffClient;
let ana: StaffClient;

afterEach(async () => {
  await ctx.close();
});

/** Sobe a API com o admin e a profissional Ana logados. */
async function setup(options: { imageRateLimitMax?: number } = {}): Promise<void> {
  ctx = await createTestApp(options);
  await addStaff(ctx.db, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: 'admin' });
  await addStaff(ctx.db, {
    email: 'ana@barbearia.com',
    password: 'senha-da-ana',
    role: 'professional',
    professionalId: ANA,
  });
  admin = new StaffClient(ctx.app);
  ana = new StaffClient(ctx.app);
  await admin.login(ADMIN_EMAIL, ADMIN_PASSWORD);
  await ana.login('ana@barbearia.com', 'senha-da-ana');
}

/** Foto JPEG de teste. */
async function jpeg(width = 800, height = 600, color = 120): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: color, g: 80, b: 40 } } })
    .jpeg()
    .toBuffer();
}

/** Corpo multipart com um arquivo no campo `file`. */
function multipart(file: Buffer, filename = 'foto-do-cliente.jpg', type = 'image/jpeg') {
  const head = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${type}\r\n\r\n`;
  return {
    payload: Buffer.concat([Buffer.from(head), file, Buffer.from(`\r\n--${BOUNDARY}--\r\n`)]),
    headers: { 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
  };
}

/** Envia uma foto como o cliente informado. */
function upload(client: StaffClient, file: Buffer, filename?: string) {
  return client.request({ method: 'POST', url: '/admin/images', ...multipart(file, filename) });
}

describe('POST /admin/images', () => {
  it('converte em WebP, usa o hash do conteúdo como id e serve com cache imutável', async () => {
    // Arrange
    await setup();

    // Act
    const response = await upload(admin, await jpeg());

    // Assert
    expect(response.statusCode).toBe(201);
    const { image } = response.json();
    expect(image).toMatchObject({ width: 800, height: 600, url: `/api/public/images/${image.id}.webp` });
    const served = await ctx.app.inject({ method: 'GET', url: `/public/images/${image.id}.webp` });
    expect(served.statusCode).toBe(200);
    expect(served.headers['content-type']).toBe('image/webp');
    expect(served.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(createHash('sha256').update(served.rawPayload).digest('hex')).toBe(image.id);
    expect(image.sizeBytes).toBe(served.rawPayload.byteLength);
  });

  it('a mesma foto enviada duas vezes vira a mesma imagem', async () => {
    // Arrange
    await setup();
    const file = await jpeg();

    // Act
    const first = (await upload(admin, file)).json().image.id;
    const second = (await upload(admin, file)).json().image.id;

    // Assert
    expect(second).toBe(first);
  });

  it('não loga bytes nem o nome original do arquivo', async () => {
    // Arrange
    await setup();

    // Act
    await upload(admin, await jpeg(), 'carlos-lima-rg.jpg');

    // Assert
    const logs = ctx.logs.join('');
    expect(logs).toContain('Imagem enviada');
    expect(logs).not.toContain('carlos-lima-rg');
  });

  it('arquivo falso é UNSUPPORTED_IMAGE (415)', async () => {
    // Arrange
    await setup();

    // Act
    const response = await upload(admin, Buffer.from('não sou uma foto'), 'foto.jpg');

    // Assert
    expect(response.statusCode).toBe(415);
    expect(response.json()).toEqual({ error: { code: 'UNSUPPORTED_IMAGE' } });
  });

  it('arquivo acima de 10 MB é FILE_TOO_LARGE (413)', async () => {
    // Arrange
    await setup();

    // Act
    const response = await upload(admin, Buffer.alloc(10 * 1024 * 1024 + 1, 1));

    // Assert
    expect(response.statusCode).toBe(413);
    expect(response.json()).toEqual({ error: { code: 'FILE_TOO_LARGE' } });
  });

  it('pedido sem arquivo é VALIDATION_ERROR', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'POST', url: '/admin/images', payload: { file: 'x' } });

    // Assert
    expect(response.statusCode).toBe(400);
  });

  it('apaga as imagens sem uso enviadas há mais de 24 h ao receber outra', async () => {
    // Arrange
    await setup();
    const old = 'c'.repeat(64);
    await new ImageRepository(ctx.db).save({
      id: old,
      bytes: new Uint8Array([1]),
      width: 300,
      height: 300,
      createdAt: ctx.clock.now() - 25 * HOUR_MS,
    });

    // Act
    await upload(admin, await jpeg(800, 600, 200));

    // Assert
    expect((await ctx.app.inject({ method: 'GET', url: `/public/images/${old}.webp` })).statusCode).toBe(404);
  });

  it('limita a 30 envios por minuto por sessão', async () => {
    // Arrange
    await setup({ imageRateLimitMax: 2 });
    const file = await jpeg();

    // Act
    const statuses = [];
    for (let attempt = 0; attempt < 3; attempt += 1) statuses.push((await upload(admin, file)).statusCode);

    // Assert
    expect(statuses).toEqual([201, 201, 429]);
  });

  it('profissional 403 e sem sessão 401, sem ler o arquivo', async () => {
    // Arrange
    await setup();
    const file = await jpeg();

    // Act
    const asProfessional = await upload(ana, file);
    const anonymous = await upload(new StaffClient(ctx.app), file);

    // Assert
    expect(asProfessional.statusCode).toBe(403);
    expect(anonymous.statusCode).toBe(401);
  });
});

describe('GET /public/images/:id.webp', () => {
  it.each(['nao-existe.webp', `${'a'.repeat(64)}.webp`, `${'a'.repeat(64)}.png`])(
    '%s é NOT_FOUND',
    async (file) => {
      // Arrange
      await setup();

      // Act
      const response = await ctx.app.inject({ method: 'GET', url: `/public/images/${file}` });

      // Assert
      expect(response.statusCode).toBe(404);
    },
  );
});
