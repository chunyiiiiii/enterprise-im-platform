import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/setup.ts"],
    fileParallelism: false,
    clearMocks: true,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: "file:./test.db",
    },
  },
})
