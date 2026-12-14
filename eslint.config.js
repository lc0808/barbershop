import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

const PURE_MESSAGE = 'Código de domínio é puro: declare a interface no domínio e implemente fora.';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/coverage/**', '**/.turbo/**', '**/node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-syntax': [
        'error',
        { selector: 'CallExpression[callee.property.name="only"]', message: 'Não commitar .only em testes.' },
        { selector: 'CallExpression[callee.property.name="skip"]', message: 'Não commitar .skip em testes.' },
      ],
    },
  },
  {
    files: ['packages/core/src/**/*.ts', 'apps/api/src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/infra/**', '**/application/**', '**/http/**'], message: PURE_MESSAGE },
            { group: ['fastify', 'drizzle-orm', 'drizzle-orm/*', 'pino', 'node:*'], message: PURE_MESSAGE },
          ],
        },
      ],
      'no-restricted-globals': ['error', { name: 'Date', message: 'Use Instant e o Clock injetado.' }],
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
);
