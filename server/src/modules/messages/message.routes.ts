import { Router } from "express"
import { z } from "zod"
import { sendSuccess } from "../../http/response.js"
import { authenticate, requireAuthContext } from "../../middleware/auth.js"
import { conversationRoom } from "../../socket/presence.js"
import { getSocketServer } from "../../socket/runtime.js"
import { listMessages, markMessagesRead, sendMessage } from "./message.service.js"

export const messageRouter = Router()
const id = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] ?? "" : value ?? ""
const messageType = z.enum(["text", "image", "voice", "file", "video", "card", "record"])
messageRouter.use("/conversations", authenticate)
messageRouter.use("/messages", authenticate)
messageRouter.get("/conversations/:conversationId/messages", async (request, response) => { const query = z.object({ cursor: z.coerce.number().int().positive().optional(), limit: z.coerce.number().int().min(1).max(100).default(30) }).parse(request.query); return sendSuccess(response, await listMessages(id(request.params.conversationId), requireAuthContext(request).userId, query.cursor, query.limit)) })
messageRouter.post("/messages", async (request, response) => { const input = z.object({ clientMessageId: z.string().min(1).max(100), conversationId: z.string().min(1), type: messageType, content: z.string().max(100000), fileId: z.string().optional(), cardUserId: z.string().optional(), quotedMessageId: z.string().optional(), isReadAfterBurn: z.boolean().optional() }).parse(request.body); const message = await sendMessage(requireAuthContext(request).userId, input); getSocketServer()?.to(conversationRoom(message.conversationId)).emit("message.created", message); return sendSuccess(response, message, 201) })
messageRouter.post("/conversations/:conversationId/read", async (request, response) => { const { sequence } = z.object({ sequence: z.number().int().nonnegative().optional() }).parse(request.body); return sendSuccess(response, await markMessagesRead(id(request.params.conversationId), requireAuthContext(request).userId, sequence)) })
