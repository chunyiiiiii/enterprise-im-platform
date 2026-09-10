import { Router } from "express"
import { sendSuccess } from "../../http/response.js"
import { authenticate, requireAuthContext } from "../../middleware/auth.js"
import { listWorkbenchApps } from "./workbench.service.js"

export const workbenchRouter = Router()
workbenchRouter.get("/workbench", authenticate, async (request, response) => { const auth = requireAuthContext(request); return sendSuccess(response, await listWorkbenchApps(auth.userId, auth.enterpriseId, auth.roles)) })
