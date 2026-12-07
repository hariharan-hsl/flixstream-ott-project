import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, 'API_')
  const apiTarget = env.API_PROXY_TARGET || 'http://localhost:5000'

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': { target: apiTarget, changeOrigin: true },
        '/uploads': { target: apiTarget, changeOrigin: true },
      },
    },
    resolve: {
      alias: {
        '@app': path.resolve(rootDir, 'src/app'),
        '@features': path.resolve(rootDir, 'src/features'),
        '@shared': path.resolve(rootDir, 'src/shared'),
        '@styles': path.resolve(rootDir, 'src/styles'),
      },
    },
  }
})
