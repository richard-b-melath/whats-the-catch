import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/** The headers the published site sends for every page, so tests run under the same rules. */
function siteHeaders() {
  const [, block = ''] = readFileSync('public/_headers', 'utf8').split(/^\/\*$/m);
  const lines = (block.split(/^\//m)[0] ?? '').matchAll(/^ {2}([\w-]+): (.+)$/gm);
  return Object.fromEntries([...lines].map(([, name = '', value = '']) => [name, value]));
}

export default defineConfig({
  // Lists the licences of everything included in the build.
  build: { license: { fileName: 'licenses.md' } },
  plugins: [react()],
  preview: { headers: siteHeaders() },
  test: { include: ['src/**/*.test.ts'] },
});
