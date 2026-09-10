import { existsSync } from "node:fs"
import path from "node:path"
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3"
import { PrismaClient } from "../generated/prisma/client.js"
import { config } from "./config.js"

function resolveDatabaseUrl(databaseUrl: string) {
  if (!databaseUrl.startsWith("file:./") && !databaseUrl.startsWith("file:../")) {
    return databaseUrl
  }

  const currentDirectory = process.cwd()
  const nestedServerDirectory = path.join(currentDirectory, "server")
  const serverDirectory = existsSync(path.join(currentDirectory, "prisma.config.ts"))
    ? currentDirectory
    : existsSync(path.join(nestedServerDirectory, "prisma.config.ts"))
      ? nestedServerDirectory
      : currentDirectory
  const relativeDatabasePath = databaseUrl.slice("file:".length)

  return `file:${path.resolve(serverDirectory, relativeDatabasePath).replaceAll("\\", "/")}`
}

export function createPrismaClient(databaseUrl = config.databaseUrl) {
  const adapter = new PrismaBetterSqlite3({ url: resolveDatabaseUrl(databaseUrl) })
  return new PrismaClient({ adapter })
}

const globalDatabase = globalThis as typeof globalThis & {
  imPrisma?: PrismaClient
}

export const prisma = globalDatabase.imPrisma ?? createPrismaClient()

if (!config.isProduction) {
  globalDatabase.imPrisma = prisma
}

export async function checkDatabaseConnection() {
  const result = await prisma.$queryRaw<Array<{ value: bigint }>>`SELECT 1 AS value`
  return Number(result[0]?.value) === 1
}
