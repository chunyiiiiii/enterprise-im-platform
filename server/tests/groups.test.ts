import request from "supertest"
import { beforeAll, describe, expect, it } from "vitest"
import { createApp } from "../src/app.js"
import { prisma } from "../src/db.js"
import { bearer, fixtureIds, setupMessagingFixture } from "./helpers/messaging-fixture.js"

let tokens: Awaited<ReturnType<typeof setupMessagingFixture>>
let groupId: string
beforeAll(async () => { tokens = await setupMessagingFixture(); const created = await request(createApp()).post("/api/v1/groups").set(bearer(tokens.alice)).send({ name: "项目群", memberIds: [fixtureIds.bob] }).expect(201); groupId = created.body.data.id })

describe("group lifecycle", () => {
  it("rejects member management by ordinary members", async () => {
    await request(createApp()).post(`/api/v1/groups/${groupId}/members`).set(bearer(tokens.bob)).send({ memberIds: [fixtureIds.carol] }).expect(403)
    await request(createApp()).post(`/api/v1/groups/${groupId}/members`).set(bearer(tokens.alice)).send({ memberIds: [fixtureIds.carol] }).expect(200)
  })
  it("publishes pinned announcements and saves per-user contacts", async () => {
    await request(createApp()).post(`/api/v1/groups/${groupId}/announcements`).set(bearer(tokens.alice)).send({ content: "今晚发布", isPinned: true }).expect(201)
    await request(createApp()).put(`/api/v1/groups/${groupId}/saved`).set(bearer(tokens.bob)).send({ saved: true }).expect(200)
    const saved = await request(createApp()).get("/api/v1/groups?saved=true").set(bearer(tokens.bob)).expect(200)
    expect(saved.body.data[0]).toMatchObject({ id: groupId, isSavedToContacts: true })
  })
  it("requires ownership transfer before leaving", async () => {
    await request(createApp()).post(`/api/v1/groups/${groupId}/leave`).set(bearer(tokens.alice)).expect(409)
    await request(createApp()).post(`/api/v1/groups/${groupId}/transfer`).set(bearer(tokens.alice)).send({ userId: fixtureIds.bob }).expect(200)
    await request(createApp()).post(`/api/v1/groups/${groupId}/leave`).set(bearer(tokens.alice)).expect(200)
    expect(await prisma.group.findUnique({ where: { id: groupId } })).toMatchObject({ ownerId: fixtureIds.bob })
  })
})
