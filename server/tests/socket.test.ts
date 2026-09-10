import { createServer } from "node:http"
import { io as createClient, type Socket as ClientSocket } from "socket.io-client"
import { Server } from "socket.io"
import request from "supertest"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import type { ClientToServerEvents, ServerToClientEvents, SocketAck } from "../../shared/events.js"
import type { MessageDTO } from "../../shared/contracts.js"
import { createApp } from "../src/app.js"
import { authenticateSocket, type SocketData } from "../src/socket/authenticate.js"
import { registerSocketEvents } from "../src/socket/register-events.js"
import { bearer, fixtureIds, setupMessagingFixture } from "./helpers/messaging-fixture.js"

let tokens: Awaited<ReturnType<typeof setupMessagingFixture>>
let conversationId: string
let server: ReturnType<typeof createServer>
let ioServer: Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>
let alice: ClientSocket<ServerToClientEvents, ClientToServerEvents>
let bob: ClientSocket<ServerToClientEvents, ClientToServerEvents>

beforeAll(async () => {
  tokens = await setupMessagingFixture()
  conversationId = (await request(createApp()).post("/api/v1/conversations/direct").set(bearer(tokens.alice)).send({ userId: fixtureIds.bob }).expect(201)).body.data.id
  server = createServer(createApp())
  ioServer = new Server(server)
  ioServer.use(authenticateSocket)
  ioServer.on("connection", (socket) => { void registerSocketEvents(ioServer, socket) })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const address = server.address()
  if (!address || typeof address === "string") throw new Error("测试服务未启动")
  const url = `http://127.0.0.1:${address.port}`
  alice = createClient(url, { auth: { token: tokens.alice }, transports: ["websocket"] })
  bob = createClient(url, { auth: { token: tokens.bob }, transports: ["websocket"] })
  await Promise.all([alice, bob].map((socket) => new Promise<void>((resolve, reject) => { socket.once("sync.required", () => resolve()); socket.once("connect_error", reject) })))
})

afterAll(async () => {
  alice?.disconnect(); bob?.disconnect()
  await new Promise<void>((resolve) => ioServer.close(() => resolve()))
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

describe("authenticated realtime messaging", () => {
  it("delivers messages and acknowledges the persisted id", async () => {
    const received = new Promise<MessageDTO>((resolve) => bob.once("message.created", resolve))
    const acknowledged = new Promise<SocketAck<MessageDTO>>((resolve) => alice.emit("message.send", { clientMessageId: "socket-message", conversationId, type: "text", content: "实时消息" }, resolve))
    const [event, ack] = await Promise.all([received, acknowledged])
    expect(event.content).toBe("实时消息")
    expect(ack.ok).toBe(true)
    if (ack.ok) expect(ack.data.id).toBe(event.id)
  })
  it("expires typing state after eight seconds", async () => {
    const stopped = new Promise<boolean>((resolve) => bob.on("typing.updated", (payload) => { if (!payload.isTyping) resolve(true) }))
    alice.emit("typing.set", { conversationId, isTyping: true })
    await expect(stopped).resolves.toBe(true)
  }, 10_000)
  it("rejects unauthenticated handshakes", async () => {
    const address = server.address()
    if (!address || typeof address === "string") throw new Error("测试服务未启动")
    const guest = createClient(`http://127.0.0.1:${address.port}`, { transports: ["websocket"] })
    await expect(new Promise<string>((resolve) => guest.once("connect_error", (error) => resolve(error.message)))).resolves.toContain("登录")
    guest.disconnect()
  })
})
