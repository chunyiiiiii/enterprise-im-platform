import type { Server } from "socket.io"
import type { ClientToServerEvents, ServerToClientEvents } from "../../../shared/events.js"
import type { ImSocket, SocketData } from "./authenticate.js"
import { registerMessageEvents } from "./message-events.js"
import { markConnected, markDisconnected, setPresence } from "./presence.js"
import { prisma } from "../db.js"

type ImServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>

export async function registerSocketEvents(server: ImServer, socket: ImSocket) {
  try {
    await markConnected(server, socket)
  } catch {
    socket.disconnect(true)
    return
  }
  registerMessageEvents(server, socket)
  socket.on("presence.set", ({ presence }) => { void setPresence(server, socket, presence) })
  const sessionHeartbeat = setInterval(() => {
    void Promise.all([
      prisma.sessionToken.findFirst({ where: { id: socket.data.auth.sessionId, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } }),
      prisma.user.findFirst({ where: { id: socket.data.auth.userId, status: "active", loginEnabled: true, deletedAt: null }, select: { id: true } }),
    ]).then(([session, user]) => { if (!session || !user) { socket.emit("session.kicked", { reason: "登录会话已失效或账号已停用" }); socket.disconnect(true) } })
  }, 5_000)
  socket.on("disconnect", () => { clearInterval(sessionHeartbeat); void markDisconnected(server, socket) })
  socket.emit("sync.required", { reason: socket.recovered ? "reconnected" : "server_reset" })
}
