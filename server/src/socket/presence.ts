import type { Server } from "socket.io"
import type { ClientToServerEvents, ServerToClientEvents } from "../../../shared/events.js"
import { prisma } from "../db.js"
import type { ImSocket, SocketData } from "./authenticate.js"

type ImServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>
const userSockets = new Map<string, Set<string>>()

export const userRoom = (userId: string) => `user:${userId}`
export const conversationRoom = (conversationId: string) => `conversation:${conversationId}`
export const adminRoom = (enterpriseId: string) => `admin:${enterpriseId}`
export const enterpriseRoom = (enterpriseId: string) => `enterprise:${enterpriseId}`

export async function markConnected(server: ImServer, socket: ImSocket) {
  const { userId, enterpriseId, permissions } = socket.data.auth
  const sockets = userSockets.get(userId) ?? new Set<string>()
  const wasOffline = sockets.size === 0
  sockets.add(socket.id)
  userSockets.set(userId, sockets)
  await socket.join(userRoom(userId))
  await socket.join(enterpriseRoom(enterpriseId))
  if (permissions.some((permission) => permission.endsWith(":read"))) await socket.join(adminRoom(enterpriseId))
  const memberships = await prisma.conversationMember.findMany({ where: { userId, leftAt: null, conversation: { deletedAt: null } }, select: { conversationId: true } })
  await socket.join(memberships.map((membership) => conversationRoom(membership.conversationId)))
  if (wasOffline) {
    await prisma.user.update({ where: { id: userId }, data: { presence: "online" } })
    server.to(enterpriseRoom(enterpriseId)).emit("presence.updated", { userId, presence: "online" })
  }
}

export async function markDisconnected(server: ImServer, socket: ImSocket) {
  const { userId, enterpriseId } = socket.data.auth
  const sockets = userSockets.get(userId)
  sockets?.delete(socket.id)
  if (sockets?.size) return
  userSockets.delete(userId)
  await prisma.user.updateMany({ where: { id: userId }, data: { presence: "offline" } })
  server.to(enterpriseRoom(enterpriseId)).emit("presence.updated", { userId, presence: "offline" })
}

export async function setPresence(server: ImServer, socket: ImSocket, presence: "online" | "busy" | "away") {
  await prisma.user.update({ where: { id: socket.data.auth.userId }, data: { presence } })
  server.to(enterpriseRoom(socket.data.auth.enterpriseId)).emit("presence.updated", { userId: socket.data.auth.userId, presence })
}
