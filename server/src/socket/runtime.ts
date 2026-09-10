import type { Server } from "socket.io"
import type { ClientToServerEvents, ServerToClientEvents } from "../../../shared/events.js"
import type { SocketData } from "./authenticate.js"

type ImServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>
let currentServer: ImServer | null = null

export function setSocketServer(server: ImServer) { currentServer = server }
export function getSocketServer() { return currentServer }
