import cors from "cors"
import express from "express"
import { config } from "./config.js"
import { errorHandler, routeNotFoundHandler } from "./middleware/error-handler.js"
import { requestIdMiddleware } from "./middleware/request-id.js"
import { authRouter } from "./modules/auth/auth.routes.js"
import {
  adminOrganizationRouter,
  organizationRouter,
} from "./modules/organizations/organization.routes.js"
import { healthRouter } from "./routes/health.js"
import { adminContactRouter, contactRouter } from "./modules/contacts/contact.routes.js"
import { conversationRouter } from "./modules/conversations/conversation.routes.js"
import { messageRouter } from "./modules/messages/message.routes.js"
import { messageActionsRouter } from "./modules/messages/message-actions.routes.js"
import { groupRouter } from "./modules/groups/group.routes.js"
import { fileRouter } from "./modules/files/file.routes.js"
import { searchRouter } from "./modules/search/search.routes.js"
import { settingsRouter } from "./modules/settings/settings.routes.js"
import { workbenchRouter } from "./modules/workbench/workbench.routes.js"
import { adminRouter } from "./modules/admin/admin.routes.js"

function isAllowedOrigin(origin: string | undefined) {
  return (
    origin === undefined ||
    config.corsOrigins.includes("*") ||
    config.corsOrigins.includes(origin)
  )
}

export function createApp() {
  const app = express()

  app.disable("x-powered-by")
  app.use(requestIdMiddleware)
  app.use(
    cors({
      credentials: true,
      origin(origin, callback) {
        callback(null, isAllowedOrigin(origin))
      },
    }),
  )
  app.use(express.json({ limit: "1mb" }))
  app.use(express.urlencoded({ extended: true, limit: "1mb" }))

  app.use("/api/v1/health", healthRouter)
  app.use("/api/v1/auth", authRouter)
  app.use("/api/v1/organization", organizationRouter)
  app.use("/api/v1", contactRouter)
  app.use("/api/v1", conversationRouter)
  app.use("/api/v1", messageRouter)
  app.use("/api/v1", messageActionsRouter)
  app.use("/api/v1", groupRouter)
  app.use("/api/v1", fileRouter)
  app.use("/api/v1", searchRouter)
  app.use("/api/v1", settingsRouter)
  app.use("/api/v1", workbenchRouter)
  app.use("/api/v1/admin", adminOrganizationRouter)
  app.use("/api/v1/admin", adminContactRouter)
  app.use("/api/v1/admin", adminRouter)

  app.use(routeNotFoundHandler)
  app.use(errorHandler)

  return app
}
