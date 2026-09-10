import { resolve } from "node:path"
import { config as loadEnv } from "dotenv"
import { defineConfig } from "prisma/config"

loadEnv({ path: resolve(import.meta.dirname, "../.env"), quiet: true })
process.env["RUST_LOG"] ??= "info"

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node dist/server/prisma/seed.js",
  },
  datasource: {
    url: process.env["PRISMA_DATABASE_URL"] ?? "file:./dev.db",
  },
})
