import request from "supertest"
import { beforeAll, describe, expect, it } from "vitest"
import { createApp } from "../src/app.js"
import { prisma } from "../src/db.js"
import { bearer, createDirect, setupMessagingFixture } from "./helpers/messaging-fixture.js"

let tokens: Awaited<ReturnType<typeof setupMessagingFixture>>
let conversationId: string
let messageId: string
beforeAll(async () => { tokens = await setupMessagingFixture(); conversationId = await createDirect(tokens.alice); const sent = await request(createApp()).post("/api/v1/messages").set(bearer(tokens.alice)).send({ clientMessageId: "action-message", conversationId, type: "text", content: "原内容" }).expect(201); messageId = sent.body.data.id })

describe("advanced message actions", () => {
  it("records edits and rejects editing another user's message", async () => {
    await request(createApp()).patch(`/api/v1/messages/${messageId}`).set(bearer(tokens.bob)).send({ content: "篡改" }).expect(403)
    await request(createApp()).patch(`/api/v1/messages/${messageId}`).set(bearer(tokens.alice)).send({ content: "新内容" }).expect(200)
    expect(await prisma.messageEdit.count({ where: { messageId } })).toBe(1)
  })
  it("persists likes and user favorites", async () => {
    await request(createApp()).put(`/api/v1/messages/${messageId}/like`).set(bearer(tokens.bob)).send({ liked: true }).expect(200)
    await request(createApp()).put(`/api/v1/messages/${messageId}/favorite`).set(bearer(tokens.bob)).send({ favorite: true }).expect(200)
    const favorites = await request(createApp()).get("/api/v1/message-favorites").set(bearer(tokens.bob)).expect(200)
    expect(favorites.body.data[0].message.id).toBe(messageId)
  })
  it("forwards bundles and recalls within three minutes", async () => {
    const targetId = await createDirect(tokens.alice, "messaging-carol")
    await request(createApp()).post("/api/v1/messages/forward").set(bearer(tokens.alice)).send({ messageIds: [messageId], conversationIds: [targetId], mode: "bundle" }).expect(201)
    expect(await prisma.message.count({ where: { conversationId: targetId, type: "record" } })).toBe(1)
    const recalled = await request(createApp()).post(`/api/v1/messages/${messageId}/recall`).set(bearer(tokens.alice)).expect(200)
    expect(recalled.body.data.status).toBe("recalled")
  })
})
