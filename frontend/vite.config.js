import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Divide el bundle: framework, animación, Supabase y editor
        // en chunks cacheables independientes del código de las páginas.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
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
    allowedHosts: true
  },
  // Config de Vitest (mismo archivo para no perder el plugin de React).
  // La cobertura se acota a las zonas con tests reales (lib, seed y el chat
  // de IA); el resto de la UI aún no tiene tests de componente. Los umbrales
  // actúan como ratchet: suben a medida que se añaden tests, nunca bajan.
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/lib/**/*.{js,jsx}', 'src/hooks/useSeedData.js', 'src/components/MihaAIChat.jsx'],
      exclude: ['**/*.test.{js,jsx}'],
      thresholds: {
        statements: 65,
        branches: 55,
        functions: 60,
        lines: 68,
      },
    },
  }
});
