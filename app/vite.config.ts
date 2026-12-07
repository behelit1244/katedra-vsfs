import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (norm.includes('src/data/private-law.json')) return 'data-private-law';
          if (norm.includes('src/data/accounting.json')) return 'data-accounting';
          if (norm.includes('src/data/economics.json')) return 'data-economics';
          if (
            norm.includes('node_modules/react/') ||
            norm.includes('node_modules/react-dom/') ||
            norm.includes('node_modules/scheduler/')
          ) {
            return 'react';
          }
          if (norm.includes('node_modules/@supabase/')) return 'supabase';
          if (norm.includes('node_modules/lucide-react/')) return 'icons';
        },
      },
    },
  },
});
