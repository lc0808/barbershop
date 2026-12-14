import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../../src/config/env.js';

describe('loadEnv', () => {
  it('aplica os padrões quando nada é informado', () => {
    // Act
    const env = loadEnv({});

    // Assert
    expect(env).toEqual({ NODE_ENV: 'development', PORT: 3000, HOST: '0.0.0.0', LOG_LEVEL: 'info' });
  });

  it('recusa porta inválida', () => {
    // Act / Assert
    expect(() => loadEnv({ PORT: 'abc' })).toThrow();
  });
});
