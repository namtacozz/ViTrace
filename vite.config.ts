import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (
            norm.includes('/node_modules/react/') ||
            norm.includes('/node_modules/react-dom/') ||
            norm.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (
            norm.includes('/node_modules/firebase/') ||
            norm.includes('/node_modules/@firebase/')
          ) {
            return 'vendor-firebase';
          }
          if (norm.includes('/src/engine/')) {
            return 'game-engine';
          }
          if (norm.includes('/src/config/')) {
            return 'game-config';
          }
          return undefined;
        },
      },
    },
  },
});
