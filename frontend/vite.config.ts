import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { bake } from './bake.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), bake()],
})
