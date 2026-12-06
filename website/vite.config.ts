import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { docs } from './scripts/docs.ts'
import { PACKAGE_LICENCES } from './src/lib/licences.ts'

export default defineConfig({
  base: './',
  build: { license: { fileName: PACKAGE_LICENCES } },
  plugins: [react(), tailwindcss(), docs()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
