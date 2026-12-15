import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../../src/config/env.js';

describe('loadEnv', () => {
  it('aplica os padrões quando nada é informado', () => {
    // Act
    const env = loadEnv({});

    // Assert
    expect(env).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      HOST: '0.0.0.0',
      LOG_LEVEL: 'info',
      PGLITE_DATA_DIR: '.data/pglite',
      CORS_ORIGIN: ['http://localhost:5173'],
      BOOKING_RATE_LIMIT_PER_MIN: 10,
      LOGIN_RATE_LIMIT_PER_MIN: 5,
      TRUST_PROXY: false,
    });
  });

  it('TRUST_PROXY aceita true e false', () => {
    // Act / Assert
    expect(loadEnv({ TRUST_PROXY: 'true' }).TRUST_PROXY).toBe(true);
    expect(loadEnv({ TRUST_PROXY: 'false' }).TRUST_PROXY).toBe(false);
    expect(() => loadEnv({ TRUST_PROXY: 'sim' })).toThrow();
  });

  it('recusa porta inválida', () => {
    // Act / Assert
    expect(() => loadEnv({ PORT: 'abc' })).toThrow();
  });
});
