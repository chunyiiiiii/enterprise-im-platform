import { defineConfig, devices } from "@playwright/test"

const e2eDatabaseUrl = "file:./e2e.db"
const localBrowserChannel = process.env.PLAYWRIGHT_CHANNEL
  || (process.platform === "win32" ? "msedge" : undefined)

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: "http://127.0.0.1:5173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [{
    name: localBrowserChannel ?? "chromium",
    use: {
      ...devices["Desktop Chrome"],
      ...(localBrowserChannel ? { channel: localBrowserChannel } : {}),
    },
  }],
  webServer: [
    {
      command: "npm run dev:server",
      url: "http://127.0.0.1:3000/api/v1/health",
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ...process.env,
        DATABASE_URL: e2eDatabaseUrl,
        PRISMA_DATABASE_URL: e2eDatabaseUrl,
      },
    },
    {
      command: "npm run dev:web",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
