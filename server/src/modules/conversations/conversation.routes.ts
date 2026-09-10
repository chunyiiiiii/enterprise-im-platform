import { Router } from "express"
import { z } from "zod"
import { sendSuccess } from "../../http/response.js"
import { authenticate, requireAuthContext } from "../../middleware/auth.js"
import { clearConversation, createDirectConversation, getConversation, hideConversation, listConversations, updateConversationSettings } from "./conversation.service.js"

export const conversationRouter = Router()
const id = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] ?? "" : value ?? ""
const settingsSchema = z.object({ isPinned: z.boolean().optional(), isMuted: z.boolean().optional(), isSavedToContacts: z.boolean().optional(), draft: z.string().max(5000).nullable().optional() })

conversationRouter.use("/conversations", authenticate)
conversationRouter.get("/conversations", async (request, response) => sendSuccess(response, await listConversations(requireAuthContext(request).userId)))
conversationRouter.post("/conversations/direct", async (request, response) => { const auth = requireAuthContext(request); const input = z.object({ userId: z.string().min(1) }).parse(request.body); return sendSuccess(response, await createDirectConversation(auth.userId, auth.enterpriseId, input.userId), 201) })
conversationRouter.get("/conversations/:conversationId", async (request, response) => sendSuccess(response, await getConversation(id(request.params.conversationId), requireAuthContext(request).userId)))
conversationRouter.patch("/conversations/:conversationId/settings", async (request, response) => sendSuccess(response, await updateConversationSettings(id(request.params.conversationId), requireAuthContext(request).userId, settingsSchema.parse(request.body))))
conversationRouter.delete("/conversations/:conversationId", async (request, response) => sendSuccess(response, await hideConversation(id(request.params.conversationId), requireAuthContext(request).userId)))
conversationRouter.post("/conversations/:conversationId/clear", async (request, response) => sendSuccess(response, await clearConversation(id(request.params.conversationId), requireAuthContext(request).userId)))
