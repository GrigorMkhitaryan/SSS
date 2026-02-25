import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react({
      babel: {
        presets: ['@babel/preset-typescript']
      }
    })
  ],
  build: {
    // Optimize build output
    rollupOptions: {
      output: {
        // Chunk splitting for better caching
        manualChunks: {
          vendor: ['react', 'react-dom'],
          charts: ['recharts'],
          pdf: ['react-pdf', 'pdfjs-dist'],
          icons: ['lucide-react'],
          utils: ['uuid', 'xlsx', 'file-saver']
        }
      }
    },
    // Generate source maps for debugging
    sourcemap: true,
    // Target modern browsers
    target: 'es2020',
    // Optimize assets
    assetsInlineLimit: 4096,
    // Clear output directory
    emptyOutDir: true
  },
  server: {
    // Development server options
    port: 5173,
    host: true,
    // Force cache busting in development
    force: true
  },
  // Optimize dependencies
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'lucide-react',
      'recharts',
      'uuid',
      'xlsx'
    ]
  },
  // Define global constants
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version || '2.1.0')
  }
});