import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../test/server';
import { api, API_URL } from './api';

describe('cliente da API', () => {
  it('usa /api no mesmo site por padrão, para o cookie do painel ser do próprio site', async () => {
    // Arrange
    let called = '';
    server.use(
      http.get(`${location.origin}/api/public/business`, ({ request }) => {
        called = request.url;
        return HttpResponse.json({ name: 'X' });
      }),
    );

    // Act
    await api.business();

    // Assert
    expect(API_URL).toBe('/api');
    expect(called).toBe(`${location.origin}/api/public/business`);
  });
});
