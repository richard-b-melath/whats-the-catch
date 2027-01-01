import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Builds the Chrome extension into dist-extension/.
export default defineConfig({
  root: 'src/extension',
  base: './',
  plugins: [react()],
  build: {
    outDir: '../../dist-extension',
    emptyOutDir: true,
    modulePreload: false,
    license: { fileName: 'licenses.md' },
    rolldownOptions: {
      input: { panel: 'src/extension/panel.html', background: 'src/extension/background.ts' },
      output: { entryFileNames: '[name].js' },
    },
  },
});
