import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@mui') || id.includes('@emotion')) return 'mui';
          if (id.includes('framer-motion') || id.includes('motion-dom')) return 'motion';
          if (id.includes('d3-')) return 'd3';
          if (id.includes('monaco')) return 'monaco';
          return 'vendor';
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
  },
});
