import { createServer } from "node:http"
import { Server as SocketServer } from "socket.io"
import type { ClientToServerEvents, ServerToClientEvents } from "../../shared/events.js"
import { createApp } from "./app.js"
import { config } from "./config.js"
import { authenticateSocket, type SocketData } from "./socket/authenticate.js"
import { registerSocketEvents } from "./socket/register-events.js"
import { setSocketServer } from "./socket/runtime.js"

const app = createApp()
const httpServer = createServer(app)
const socketServer = new SocketServer<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(httpServer, {
  path: "/socket.io",
  cors: {
    credentials: true,
    origin: config.corsOrigins,
  },
})
setSocketServer(socketServer)

socketServer.use(authenticateSocket)
socketServer.on("connection", (socket) => { void registerSocketEvents(socketServer, socket) })

httpServer.listen(config.port, config.host, () => {
  console.log(`IM server listening on http://${config.host}:${config.port}`)
})

function shutdown(signal: NodeJS.Signals) {
  console.log(`Received ${signal}; shutting down IM server`)
  socketServer.close(() => {
    httpServer.close((error) => {
      if (error) {
        console.error("Failed to close HTTP server", error)
        process.exitCode = 1
      }
    })
  })
}

process.once("SIGINT", shutdown)
process.once("SIGTERM", shutdown)
