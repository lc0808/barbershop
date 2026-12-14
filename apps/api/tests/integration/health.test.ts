import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.js';

describe('app HTTP', () => {
  let app: FastifyInstance;

  afterEach(async () => {
    await app.close();
  });

  it('responde ok no health check', async () => {
    // Arrange
    app = buildApp();

    // Act
    const response = await app.inject({ method: 'GET', url: '/health' });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
  });

  it('responde NOT_FOUND no envelope padrão para rota inexistente', async () => {
    // Arrange
    app = buildApp();

    // Act
    const response = await app.inject({ method: 'GET', url: '/nao-existe' });

    // Assert
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: { code: 'NOT_FOUND' } });
  });

  it('responde INTERNAL sem expor detalhes quando uma rota lança erro', async () => {
    // Arrange
    app = buildApp();
    app.get('/boom', () => {
      throw new Error('detalhe interno');
    });

    // Act
    const response = await app.inject({ method: 'GET', url: '/boom' });

    // Assert
    expect(response.statusCode).toBe(500);
    expect(response.body).not.toContain('detalhe interno');
    expect(response.json()).toEqual({ error: { code: 'INTERNAL' } });
  });
});
