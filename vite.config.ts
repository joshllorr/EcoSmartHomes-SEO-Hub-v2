import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

function resolveSentryRelease(): string {
  let fpVersion = '0.0.0';
  try {
    const fpPath = path.resolve(
      import.meta.dirname,
      'src/deployment/fingerprint.json',
    );
    const parsed = JSON.parse(fs.readFileSync(fpPath, 'utf8'));
    if (parsed?.version) {
      fpVersion = String(parsed.version);
    }
  } catch {
    // fallback to 0.0.0
  }

  const raw =
    process.env.SENTRY_RELEASE ||
    process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ||
    process.env.GITHUB_SHA?.slice(0, 7) ||
    fpVersion;

  return raw.startsWith('ecosmarthomes-seo-hub@')
    ? raw
    : `ecosmarthomes-seo-hub@${raw}`;
}

export default defineConfig(() => {
  const sentryRelease = resolveSentryRelease();
  return {
    define: {
      'process.env': {},
      'import.meta.env.VITE_SENTRY_RELEASE': JSON.stringify(sentryRelease),
    },
    plugins: [react(), tailwindcss()],
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react-router-dom',
        'lucide-react',
        '@sentry/react',
        'motion/react',
        'recharts',
        'd3',
        'jspdf',
        'react-markdown',
        'zustand',
      ],
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify - file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
        '/health': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
        '/ws': {
          target: 'ws://localhost:3000',
          ws: true,
        },
      },
    },
    build: {
      sourcemap:
        process.env.SENTRY_UPLOAD_SOURCEMAPS === 'true' ? 'hidden' : false,
      target: ['esnext', 'safari13'],
      cssTarget: 'safari13',
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          entryFileNames: `assets/[name].[hash].js`,
          chunkFileNames: `assets/[name].[hash].js`,
          assetFileNames: `assets/[name].[hash].[ext]`,
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (
                id.includes('react-dom') ||
                id.includes('/react/') ||
                id.includes('react-router')
              ) {
                return 'vendor-react';
              }
              if (
                id.includes('recharts') ||
                id.includes('/d3') ||
                id.includes('d3-')
              ) {
                return 'vendor-charts';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('jspdf')) {
                return 'vendor-pdf';
              }
              if (id.includes('motion')) {
                return 'vendor-motion';
              }
              if (id.includes('@sentry')) {
                return 'vendor-sentry';
              }
              if (id.includes('react-markdown')) {
                return 'vendor-markdown';
              }
            }
          },
        },
      },
    },
  };
});
