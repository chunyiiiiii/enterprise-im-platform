import type { Socket } from "socket.io"
import type { ClientToServerEvents, ServerToClientEvents } from "../../../shared/events.js"
import type { AuthContext } from "../middleware/auth.js"
import { authenticateAccessToken } from "../modules/auth/auth.service.js"

export interface SocketData { auth: AuthContext }
export type ImSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>

export async function authenticateSocket(socket: ImSocket, next: (error?: Error) => void) {
  try {
    const token = typeof socket.handshake.auth.token === "string" ? socket.handshake.auth.token : null
    if (!token) throw new Error("请先登录")
    socket.data.auth = await authenticateAccessToken(token)
    next()
  } catch (error) {
    next(new Error(error instanceof Error ? error.message : "登录凭据无效"))
  }
}
