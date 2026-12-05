import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('../', import.meta.url)), 'API_PORT')
  return {
    server: {
      proxy: {
        '/api': `http://127.0.0.1:${env.API_PORT || 3001}`
      }
    },
    plugins: [
      react({
        babel: {
          compact: false,
          parserOpts: {
            plugins: ['decorators-legacy', 'classProperties']
          },
          generatorOpts: {
            compact: false,
            minified: false,
            retainLines: false
          },
          shouldPrintComment: () => false
        }
      })
    ],
    build: {
      target: 'esnext',
      minify: 'esbuild',
      cssMinify: true,
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom'],
          },
          chunkFileNames: 'assets/[name]-[hash].js',
          entryFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash].[ext]',
        },
      },
      chunkSizeWarningLimit: 1000,
    },
    esbuild: {
      target: 'esnext',
      logOverride: { 'this-is-undefined-in-esm': 'silent' }
    },
    optimizeDeps: {
      esbuildOptions: {
        target: 'esnext'
      }
    }
  }
})
