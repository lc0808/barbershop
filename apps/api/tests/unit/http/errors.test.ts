import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { sendError } from '../../../src/http/errors.js';

describe('sendError', () => {
  it.each([
    ['UNAUTHENTICATED', 401],
    ['INVALID_CREDENTIALS', 401],
    ['FORBIDDEN', 403],
    ['NOT_STARTED', 409],
    ['INVALID_COMBO', 422],
    ['EMAIL_TAKEN', 409],
    ['ACCESS_EXISTS', 409],
    ['LAST_ADMIN', 409],
    ['FILE_TOO_LARGE', 413],
    ['UNSUPPORTED_IMAGE', 415],
    ['IMAGE_NOT_FOUND', 404],
    ['GALLERY_FULL', 409],
  ] as const)('%s responde %i com o envelope padrão', async (code, status) => {
    // Arrange
    const app = Fastify();
    app.get('/', (_request, reply) => sendError(reply, code));

    // Act
    const response = await app.inject({ method: 'GET', url: '/' });

    // Assert
    expect(response.statusCode).toBe(status);
    expect(response.json()).toEqual({ error: { code } });
  });
});
