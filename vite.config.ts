import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves project repositories from /<repository-name>/.
const repository = process.env.GITHUB_REPOSITORY?.split('/')[1];

export default defineConfig({
  plugins: [react()],
  base: repository ? `/${repository}/` : '/',
  build: {
    // The lazy-loaded Three.js vendor chunk is about 130 kB compressed.
    chunkSizeWarningLimit: 525,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.replaceAll('\\', '/').includes('/node_modules/three/')) return 'three';
        },
      },
    },
  },
});
