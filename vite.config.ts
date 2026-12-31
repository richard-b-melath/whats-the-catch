import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Lists the licences of everything included in the build.
  build: { license: { fileName: 'licenses.md' } },
  plugins: [react()],
  test: { include: ['src/**/*.test.ts'] },
});
