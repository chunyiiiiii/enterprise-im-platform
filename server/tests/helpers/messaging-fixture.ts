import { hash } from "bcryptjs"
import request from "supertest"
import { createApp } from "../../src/app.js"
import { prisma } from "../../src/db.js"

export const fixturePassword = "Password123!"
export const fixtureIds = { enterprise: "messaging-enterprise", alice: "messaging-alice", bob: "messaging-bob", carol: "messaging-carol" }

export async function setupMessagingFixture() {
  await prisma.enterprise.deleteMany()
  const passwordHash = await hash(fixturePassword, 4)
  await prisma.enterprise.create({ data: { id: fixtureIds.enterprise, code: "MSG-TEST", name: "消息测试企业", users: { create: [
    { id: fixtureIds.alice, username: "msg-alice", phone: "13710000001", email: "alice@msg.test", passwordHash, name: "爱丽丝" },
    { id: fixtureIds.bob, username: "msg-bob", phone: "13710000002", email: "bob@msg.test", passwordHash, name: "鲍勃" },
    { id: fixtureIds.carol, username: "msg-carol", phone: "13710000003", email: "carol@msg.test", passwordHash, name: "卡萝" },
  ] } } })
  const login = async (account: string) => (await request(createApp()).post("/api/v1/auth/login/password").set("X-Device-Id", `device-${account}`).send({ account, password: fixturePassword }).expect(200)).body.data.tokens.accessToken as string
  return { alice: await login("alice@msg.test"), bob: await login("bob@msg.test"), carol: await login("carol@msg.test") }
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })

export async function createDirect(token: string, targetId = fixtureIds.bob) {
  const response = await request(createApp()).post("/api/v1/conversations/direct").set(bearer(token)).send({ userId: targetId }).expect(201)
  return response.body.data.id as string
}
