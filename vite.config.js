import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { createHash } from 'crypto'

const isElectron = process.env.VITE_ELECTRON === 'true'

function generateBuildHash() {
  const timestamp = Date.now().toString()
  return createHash('md5').update(timestamp).digest('hex').slice(0, 8)
}

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'copy-public-assets',
      apply: 'build',
      generateBundle() {
        // Copy favicon.ico to dist root
        try {
          mkdirSync('dist', { recursive: true })
          copyFileSync('public/icons/favicon.ico', 'dist/favicon.ico')
          copyFileSync('public/manifest.json', 'dist/manifest.json')
        } catch (err) {
          console.warn('Could not copy public assets:', err.message)
        }
      }
    },
    {
      name: 'inject-build-hash',
      apply: 'build',
      writeBundle() {
        // Inject build hash into service worker
        try {
          const buildHash = generateBuildHash()
          const swPath = 'dist/sw.js'
          const swContent = readFileSync('public/sw.js', 'utf-8')
          const updatedSW = swContent.replace(
            /const CACHE = 'swiftnote-v\d+'/,
            `const CACHE = 'swiftnote-${buildHash}'`
          )
          copyFileSync('public/sw.js', swPath)
          writeFileSync(swPath, updatedSW)
          console.log(`✓ Service worker cache updated: swiftnote-${buildHash}`)
        } catch (err) {
          console.warn('Could not update service worker:', err.message)
        }
      }
    }
  ],
  server: {
    // Configure HMR based on environment
    hmr: isElectron ? false : {
      protocol: 'ws',
      host: 'localhost',
      port: 5173
    }
  },
  build: {
    target: 'esnext',
    minify: 'esbuild',
    sourcemap: false,
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          marked: ['marked']
        }
      }
    }
  }
})