import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../support/testApp.js';

describe('app HTTP', () => {
  let ctx: TestApp;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('responde ok no health check', async () => {
    // Act
    const response = await ctx.app.inject({ method: 'GET', url: '/health' });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
  });

  it('responde NOT_FOUND no envelope padrão para rota inexistente', async () => {
    // Act
    const response = await ctx.app.inject({ method: 'GET', url: '/nao-existe' });

    // Assert
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: { code: 'NOT_FOUND' } });
  });

  it('responde INTERNAL sem expor detalhes quando algo inesperado falha', async () => {
    // Arrange
    await ctx.db.execute('drop table business_settings cascade');

    // Act
    const response = await ctx.app.inject({
      method: 'GET',
      url: `/public/slots?date=2026-12-15&serviceIds=c0000000-0000-4000-8000-000000000001&professionalId=any`,
    });

    // Assert
    expect(response.statusCode).toBe(500);
    expect(response.body).not.toContain('business_settings');
    expect(response.json()).toEqual({ error: { code: 'INTERNAL' } });
  });
});
