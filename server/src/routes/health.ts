import { Router } from "express"
import { config } from "../config.js"
import { checkDatabaseConnection } from "../db.js"
import { sendSuccess } from "../http/response.js"

export const healthRouter = Router()

healthRouter.get("/", async (_request, response, next) => {
  try {
    const databaseConnected = await checkDatabaseConnection()
    return sendSuccess(response, {
      status: "ok" as const,
      version: config.appVersion,
      database: { status: databaseConnected ? ("ok" as const) : ("error" as const) },
    })
  } catch (error) {
    next(error)
  }
})
