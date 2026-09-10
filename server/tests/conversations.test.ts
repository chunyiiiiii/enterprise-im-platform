import request from "supertest"
import { beforeAll, describe, expect, it } from "vitest"
import { createApp } from "../src/app.js"
import { prisma } from "../src/db.js"
import { bearer, createDirect, fixtureIds, setupMessagingFixture } from "./helpers/messaging-fixture.js"

let tokens: Awaited<ReturnType<typeof setupMessagingFixture>>
beforeAll(async () => { tokens = await setupMessagingFixture() })

describe("conversation persistence", () => {
  it("creates direct conversations idempotently", async () => {
    const first = await createDirect(tokens.alice)
    const second = await createDirect(tokens.alice)
    expect(second).toBe(first)
    expect(await prisma.conversation.count({ where: { type: "direct" } })).toBe(1)
  })
  it("keeps pin, mute and draft settings isolated per user", async () => {
    const conversationId = await createDirect(tokens.alice)
    await request(createApp()).patch(`/api/v1/conversations/${conversationId}/settings`).set(bearer(tokens.alice)).send({ isPinned: true, isMuted: true, draft: "稍后回复" }).expect(200)
    const alice = await request(createApp()).get("/api/v1/conversations").set(bearer(tokens.alice)).expect(200)
    const bob = await request(createApp()).get("/api/v1/conversations").set(bearer(tokens.bob)).expect(200)
    expect(alice.body.data.items[0]).toMatchObject({ isPinned: true, isMuted: true, draft: "稍后回复" })
    expect(bob.body.data.items[0]).toMatchObject({ isPinned: false, isMuted: false, draft: null })
  })
  it("hides a conversation for only one user", async () => {
    const conversationId = await createDirect(tokens.alice, fixtureIds.carol)
    await request(createApp()).delete(`/api/v1/conversations/${conversationId}`).set(bearer(tokens.alice)).expect(200)
    expect((await request(createApp()).get("/api/v1/conversations").set(bearer(tokens.alice))).body.data.items.some((item: { id: string }) => item.id === conversationId)).toBe(false)
    expect((await request(createApp()).get("/api/v1/conversations").set(bearer(tokens.carol))).body.data.items.some((item: { id: string }) => item.id === conversationId)).toBe(true)
  })
})
