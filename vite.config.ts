import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Relative links work both on the website, which lives in a folder, and inside the phone apps.
  base: './',
  resolve: {
    alias: {
      // jsPDF can use these to turn web pages into PDFs, which we don't do. They add 400 KB.
      canvg: '/src/pdf/unused.ts',
      dompurify: '/src/pdf/unused.ts',
      html2canvas: '/src/pdf/unused.ts',
    },
  },
})
