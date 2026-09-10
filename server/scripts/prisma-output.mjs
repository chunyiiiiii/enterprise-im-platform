import { readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"

const outputDirectory = path.resolve(import.meta.dirname, "../generated/prisma")
const generatedRoot = path.resolve(import.meta.dirname, "../generated")

if (path.dirname(outputDirectory) !== generatedRoot || path.basename(outputDirectory) !== "prisma") {
  throw new Error(`Refusing to modify unexpected Prisma output path: ${outputDirectory}`)
}

const action = process.argv[2]

if (action === "clean") {
  await rm(outputDirectory, { recursive: true, force: true })
} else if (action === "mark-esm") {
  const packagePath = path.join(outputDirectory, "package.json")
  let packageJson = {}
  try {
    packageJson = JSON.parse(await readFile(packagePath, "utf8"))
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error
  }
  await writeFile(packagePath, `${JSON.stringify({ ...packageJson, type: "module" }, null, 2)}\n`, "utf8")
} else {
  throw new Error("Usage: node scripts/prisma-output.mjs <clean|mark-esm>")
}
