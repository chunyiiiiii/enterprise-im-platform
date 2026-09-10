import { Router } from "express"
import { z } from "zod"
import { sendSuccess } from "../../http/response.js"
import { authenticate, requireAuthContext } from "../../middleware/auth.js"
import { conversationRoom } from "../../socket/presence.js"
import { getSocketServer } from "../../socket/runtime.js"
import { burnMessage, editMessage, forwardMessages, listFavorites, listMessageReaders, recallMessage, reportScreenshot, setMessageFavorite, setMessageLiked } from "./message.service.js"

export const messageActionsRouter = Router()
const id = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] ?? "" : value ?? ""
messageActionsRouter.use("/conversations", authenticate)
messageActionsRouter.use("/messages", authenticate)
messageActionsRouter.use("/message-favorites", authenticate)
messageActionsRouter.patch("/messages/:messageId", async (request, response) => sendSuccess(response, await editMessage(id(request.params.messageId), requireAuthContext(request).userId, z.object({ content: z.string().trim().min(1).max(100000) }).parse(request.body).content)))
messageActionsRouter.post("/messages/:messageId/recall", async (request, response) => sendSuccess(response, await recallMessage(id(request.params.messageId), requireAuthContext(request).userId)))
messageActionsRouter.put("/messages/:messageId/like", async (request, response) => sendSuccess(response, await setMessageLiked(id(request.params.messageId), requireAuthContext(request).userId, z.object({ liked: z.boolean() }).parse(request.body).liked)))
messageActionsRouter.put("/messages/:messageId/favorite", async (request, response) => sendSuccess(response, await setMessageFavorite(id(request.params.messageId), requireAuthContext(request).userId, z.object({ favorite: z.boolean() }).parse(request.body).favorite)))
messageActionsRouter.get("/message-favorites", async (request, response) => sendSuccess(response, await listFavorites(requireAuthContext(request).userId)))
messageActionsRouter.get("/messages/:messageId/readers", async (request, response) => sendSuccess(response, await listMessageReaders(id(request.params.messageId), requireAuthContext(request).userId)))
messageActionsRouter.post("/messages/:messageId/burn", async (request, response) => sendSuccess(response, await burnMessage(id(request.params.messageId), requireAuthContext(request).userId)))
messageActionsRouter.post("/messages/forward", async (request, response) => { const input = z.object({ messageIds: z.array(z.string()).min(1).max(100), conversationIds: z.array(z.string()).min(1).max(20), mode: z.enum(["individual", "bundle"]).default("individual") }).parse(request.body); const created = await forwardMessages(requireAuthContext(request).userId, input.messageIds, input.conversationIds, input.mode); for (const message of created) getSocketServer()?.to(conversationRoom(message.conversationId)).emit("message.created", message); return sendSuccess(response, created, 201) })
messageActionsRouter.post("/conversations/:conversationId/screenshot", async (request, response) => { const input = z.object({ capturedAt: z.string().datetime() }).parse(request.body); return sendSuccess(response, await reportScreenshot(id(request.params.conversationId), requireAuthContext(request).userId, input.capturedAt), 201) })
