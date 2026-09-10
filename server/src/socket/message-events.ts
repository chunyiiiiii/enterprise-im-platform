import type { Server } from "socket.io"
import type { ApiErrorPayload } from "../../../shared/contracts.js"
import type { ClientToServerEvents, ServerToClientEvents, SocketAck } from "../../../shared/events.js"
import { AppError } from "../http/errors.js"
import { listConversations } from "../modules/conversations/conversation.service.js"
import { editMessage, markMessagesRead, recallMessage, reportScreenshot, sendMessage, setMessageLiked } from "../modules/messages/message.service.js"
import type { ImSocket, SocketData } from "./authenticate.js"
import { conversationRoom } from "./presence.js"

type ImServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>
const typingTimers = new Map<string, ReturnType<typeof setTimeout>>()

function failure(error: unknown): SocketAck<never> {
  const payload: ApiErrorPayload = error instanceof AppError ? error.toPayload("socket") : { code: "INTERNAL_ERROR", message: error instanceof Error ? error.message : "服务器内部错误", requestId: "socket", details: null }
  return { ok: false, error: payload }
}

export function registerMessageEvents(server: ImServer, socket: ImSocket) {
  const userId = socket.data.auth.userId
  socket.on("conversation.sync", async (_payload, acknowledge) => {
    try { const summary = await listConversations(userId); acknowledge({ ok: true, data: { items: summary.items, nextCursor: null, hasMore: false } }) } catch (error) { acknowledge(failure(error)) }
  })
  socket.on("message.send", async (payload, acknowledge) => {
    try { const message = await sendMessage(userId, payload); await socket.join(conversationRoom(message.conversationId)); server.to(conversationRoom(message.conversationId)).emit("message.created", message); socket.emit("message.ack", { clientMessageId: payload.clientMessageId, message }); acknowledge({ ok: true, data: message }) } catch (error) { acknowledge(failure(error)) }
  })
  socket.on("message.edit", async (payload, acknowledge) => {
    try { const message = await editMessage(payload.messageId, userId, payload.content); server.to(conversationRoom(message.conversationId)).emit("message.updated", message); acknowledge({ ok: true, data: message }) } catch (error) { acknowledge(failure(error)) }
  })
  socket.on("message.recall", async (payload, acknowledge) => {
    try { const message = await recallMessage(payload.messageId, userId); server.to(conversationRoom(message.conversationId)).emit("message.recalled", message); acknowledge({ ok: true, data: message }) } catch (error) { acknowledge(failure(error)) }
  })
  socket.on("message.like", async (payload, acknowledge) => {
    try { const message = await setMessageLiked(payload.messageId, userId, payload.liked); server.to(conversationRoom(message.conversationId)).emit("message.updated", message); acknowledge({ ok: true, data: message }) } catch (error) { acknowledge(failure(error)) }
  })
  socket.on("message.read", async (payload, acknowledge) => {
    try { const result = await markMessagesRead(payload.conversationId, userId, payload.sequence); server.to(conversationRoom(payload.conversationId)).emit("message.read", { ...result, userId }); acknowledge({ ok: true, data: undefined }) } catch (error) { acknowledge(failure(error)) }
  })
  socket.on("typing.set", (payload) => {
    const key = `${payload.conversationId}:${userId}`
    const previous = typingTimers.get(key)
    if (previous) clearTimeout(previous)
    const emit = (isTyping: boolean) => server.to(conversationRoom(payload.conversationId)).except(socket.id).emit("typing.updated", { conversationId: payload.conversationId, userId, isTyping, expiresAt: new Date(Date.now() + (isTyping ? 8_000 : 0)).toISOString() })
    emit(payload.isTyping)
    if (payload.isTyping) typingTimers.set(key, setTimeout(() => { emit(false); typingTimers.delete(key) }, 8_000))
  })
  socket.on("screenshot.report", async (payload, acknowledge) => {
    try { const message = await reportScreenshot(payload.conversationId, userId, payload.capturedAt); server.to(conversationRoom(payload.conversationId)).emit("message.created", message); acknowledge({ ok: true, data: message }) } catch (error) { acknowledge(failure(error)) }
  })
  socket.on("disconnect", () => {
    for (const [key, timer] of typingTimers) if (key.endsWith(`:${userId}`)) { clearTimeout(timer); typingTimers.delete(key) }
  })
}
