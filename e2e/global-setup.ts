import { spawnSync } from "node:child_process"

export default function globalSetup() {
  const npmCli = process.env.npm_execpath
  const command = npmCli ? process.execPath : process.platform === "win32" ? "npm.cmd" : "npm"
  const args = npmCli ? [npmCli, "run", "db:reset"] : ["run", "db:reset"]
  const databaseEnvironment = {
    ...process.env,
    DATABASE_URL: "file:./e2e.db",
    PRISMA_DATABASE_URL: "file:./e2e.db",
  }
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    env: databaseEnvironment,
    stdio: "inherit",
    shell: !npmCli && process.platform === "win32",
  })
  if (result.error) throw new Error(`E2E database reset failed to start: ${result.error.message}`)
  if (result.signal) throw new Error(`E2E database reset terminated by signal ${result.signal}`)
  if (result.status !== 0) throw new Error(`E2E database reset failed with exit code ${result.status ?? "unknown"}`)
}
