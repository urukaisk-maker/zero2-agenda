import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Divide el bundle: framework, animación, gráficos, Supabase y editor
        // en chunks cacheables independientes del código de las páginas.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
          charts: ['chart.js', 'react-chartjs-2'],
          supabase: ['@supabase/supabase-js'],
          // quill (2.0.2, override) vive anidado bajo react-quill-new y lo sigue
      // a este chunk automáticamente; solo listamos el entry resoluble
      quill: ['react-quill-new'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true
      },
      '/v1': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true
      }
    }
  }
});
