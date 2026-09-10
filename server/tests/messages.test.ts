import request from "supertest"
import { beforeAll, describe, expect, it } from "vitest"
import { createApp } from "../src/app.js"
import { prisma } from "../src/db.js"
import { bearer, createDirect, setupMessagingFixture } from "./helpers/messaging-fixture.js"

let tokens: Awaited<ReturnType<typeof setupMessagingFixture>>
let conversationId: string
beforeAll(async () => { tokens = await setupMessagingFixture(); conversationId = await createDirect(tokens.alice) })

describe("reliable messages", () => {
  it("deduplicates a client message id and assigns sequences", async () => {
    const payload = { clientMessageId: "same-client-id", conversationId, type: "text", content: "你好" }
    const first = await request(createApp()).post("/api/v1/messages").set(bearer(tokens.alice)).send(payload).expect(201)
    const second = await request(createApp()).post("/api/v1/messages").set(bearer(tokens.alice)).send(payload).expect(201)
    expect(second.body.data.id).toBe(first.body.data.id)
    expect(await prisma.message.count({ where: { conversationId } })).toBe(1)
  })
  it("rejects a non-member and supports cursor history", async () => {
    await request(createApp()).post("/api/v1/messages").set(bearer(tokens.carol)).send({ clientMessageId: "intrusion", conversationId, type: "text", content: "越权" }).expect(403)
    await request(createApp()).post("/api/v1/messages").set(bearer(tokens.alice)).send({ clientMessageId: "second", conversationId, type: "text", content: "第二条" }).expect(201)
    const page = await request(createApp()).get(`/api/v1/conversations/${conversationId}/messages?limit=1`).set(bearer(tokens.bob)).expect(200)
    expect(page.body.data.items).toHaveLength(1)
    expect(page.body.data.hasMore).toBe(true)
  })
  it("updates read position and unread totals", async () => {
    await request(createApp()).post(`/api/v1/conversations/${conversationId}/read`).set(bearer(tokens.bob)).send({ sequence: 2 }).expect(200)
    const summary = await request(createApp()).get("/api/v1/conversations").set(bearer(tokens.bob)).expect(200)
    expect(summary.body.data.totalUnread).toBe(0)
  })
})
