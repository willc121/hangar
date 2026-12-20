import { defineConfig } from '@playwright/test'

const prefix = '/hangar/projects/medevac/'
const baseURL = `http://127.0.0.1:4187${prefix}`

export default defineConfig({
  testDir: './browser',
  reporter: 'line',
  use: { baseURL, viewport: { width: 1280, height: 720 } },
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port 4187 --strictPort --base ${prefix}`,
    url: baseURL,
  },
})
