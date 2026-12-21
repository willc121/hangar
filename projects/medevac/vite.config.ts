import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const fontLicenses = ['sans', 'sans-condensed', 'mono'].map(family =>
  readFileSync(new URL(import.meta.resolve(`@fontsource/ibm-plex-${family}/LICENSE`)), 'utf8'),
)

export default defineConfig({
  base: './',
  build: {
    assetsDir: '',
    assetsInlineLimit: path => path.endsWith('.woff2') ? true : undefined,
  },
  plugins: [
    react(),
    {
      name: 'ibm-plex-licenses',
      transformIndexHtml: () => [{
        tag: 'script', attrs: { type: 'text/plain', id: 'font-licenses' },
        children: fontLicenses.join('\n'), injectTo: 'body',
      }],
    },
  ],
})
