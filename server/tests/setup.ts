import { execFileSync } from "node:child_process"
import { existsSync, rmSync } from "node:fs"
import { resolve } from "node:path"

const serverRoot = resolve(import.meta.dirname, "..")
const prismaCli = resolve(serverRoot, "node_modules/prisma/build/index.js")
const databasePath = resolve(serverRoot, "test.db")
const databaseUrl = "file:./test.db"

function removeTestDatabase() {
  for (const path of [
    databasePath,
    `${databasePath}-journal`,
    `${databasePath}-shm`,
    `${databasePath}-wal`,
  ]) {
    if (existsSync(path)) {
      rmSync(path)
    }
  }
}

export default function setupDatabase() {
  removeTestDatabase()
  execFileSync(process.execPath, [prismaCli, "db", "push", "--url", databaseUrl], {
    cwd: serverRoot,
    env: { ...process.env, RUST_LOG: "info" },
    stdio: "pipe",
  })

}
