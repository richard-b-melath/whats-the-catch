import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const noRawHtml = {
  selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
  message: 'Agreement and AI text must be rendered as text, never as HTML.',
};

const storage = ['localStorage', 'sessionStorage', 'indexedDB'];
const network = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'];

export default tseslint.config(
  { ignores: ['dist', 'dist-extension', 'coverage', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    rules: {
      'no-restricted-syntax': ['error', noRawHtml],
      // Documents and keys must not be stored. theme.ts is the only exception.
      // Only src/providers may use the network.
      'no-restricted-globals': ['error', ...storage, ...network],
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'localStorage' },
        { object: 'window', property: 'sessionStorage' },
        { object: 'window', property: 'indexedDB' },
        { object: 'window', property: 'fetch' },
        { object: 'navigator', property: 'sendBeacon' },
      ],
    },
  },
  {
    files: ['src/app/theme.ts'],
    rules: { 'no-restricted-globals': ['error', ...network] },
  },
  {
    files: ['src/providers/**/*.ts'],
    rules: { 'no-restricted-globals': ['error', ...storage] },
  },
  {
    // The analysis core stays free of UI code and network access.
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'react',
            'react-dom',
            'react-dom/*',
            '**/app/**',
            '**/features/**',
            '**/providers/**',
          ],
        },
      ],
      'no-restricted-globals': ['error', ...storage, ...network, 'window', 'document', 'navigator'],
    },
  },
  {
    files: ['scripts/**/*.mjs', 'evaluation/**/*.mjs'],
    languageOptions: { globals: { ...globals.node, document: 'readonly' } },
  },
);
