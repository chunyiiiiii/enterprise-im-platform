import { Router } from "express"
import { z } from "zod"
import { sendSuccess } from "../../http/response.js"
import { authenticate, requireAuthContext } from "../../middleware/auth.js"
import { globalSearch } from "./search.service.js"

export const searchRouter = Router()

searchRouter.get("/search", authenticate, async (request, response) => {
  const auth = requireAuthContext(request)
  const input = z.object({ keyword: z.string().trim().min(1).max(100), conversationId: z.string().min(1).optional() }).parse(request.query)
  return sendSuccess(response, await globalSearch(auth.userId, auth.enterpriseId, input.keyword, input.conversationId))
})
