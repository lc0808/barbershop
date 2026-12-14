import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { conditions: ['@barbershop/source'] },
  ssr: { resolve: { conditions: ['@barbershop/source'] } },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
