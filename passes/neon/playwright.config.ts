import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  expect: {
    timeout: 20_000,
  },
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: `rm -rf .data/e2e-store.json .workflow-data && ./node_modules/.bin/next dev --port ${PORT}`,
    port: PORT,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: 'ignore',
    stderr: 'pipe',
    env: {
      ...process.env,
      SIMULATION_STUB_MODE: 'true',
      SIMULATION_STORAGE: 'file',
      SIMULATION_FILE_PATH: '.data/e2e-store.json',
      AI_GATEWAY_API_KEY: '',
    },
  },
});
