import { hash } from "bcryptjs"
import request from "supertest"
import { beforeAll, describe, expect, it } from "vitest"
import { createApp } from "../src/app.js"
import { prisma } from "../src/db.js"

const enterpriseId = "contact-test-enterprise"
const password = "Password123!"
const ids = { alice: "contact-user-alice", bob: "contact-user-bob", carol: "contact-user-carol", admin: "contact-user-admin", department: "contact-department" }
let tokens: Record<string, string> = {}

async function login(account: string) { const response = await request(createApp()).post("/api/v1/auth/login/password").set("X-Device-Id", `contact-device-${account}`).send({ account, password }).expect(200); return response.body.data.tokens.accessToken as string }
const auth = (token: string) => ({ Authorization: `Bearer ${token}` })

beforeAll(async () => {
  await prisma.enterprise.deleteMany()
  const passwordHash = await hash(password, 4)
  await prisma.enterprise.create({ data: { id: enterpriseId, code: "CONTACT-TEST", name: "联系人测试企业", departments: { create: { id: ids.department, name: "产品部" } }, users: { create: [
    { id: ids.alice, username: "contactalice", phone: "13600000001", email: "alice@contact.test", passwordHash, name: "爱丽丝", departmentMemberships: { create: { departmentId: ids.department, isPrimary: true } } },
    { id: ids.bob, username: "contactbob", phone: "13600000002", email: "bob@contact.test", passwordHash, name: "鲍勃", departmentMemberships: { create: { departmentId: ids.department, isPrimary: true } } },
    { id: ids.carol, username: "contactcarol", phone: "13600000003", email: "carol@contact.test", passwordHash, name: "卡萝", departmentMemberships: { create: { departmentId: ids.department, isPrimary: true } } },
    { id: ids.admin, username: "contactadmin", phone: "13600000004", email: "admin@contact.test", passwordHash, name: "联系人管理员" },
  ] } } })
  await prisma.adminRole.create({ data: { enterpriseId, code: "OPERATION_ADMIN", name: "联系人管理员", permissions: { create: ["contact:read", "contact:write"].map((permission) => ({ permission })) }, userRoles: { create: { userId: ids.admin } } } })
  tokens = { alice: await login("alice@contact.test"), bob: await login("bob@contact.test"), carol: await login("carol@contact.test"), admin: await login("admin@contact.test") }
})

describe("contact relationship lifecycle", () => {
  it("creates one pending request and blocks duplicates", async () => {
    await request(createApp()).post("/api/v1/friend-requests").set(auth(tokens.alice!)).send({ userId: ids.bob, message: "你好" }).expect(201)
    await request(createApp()).post("/api/v1/friend-requests").set(auth(tokens.alice!)).send({ userId: ids.bob }).expect(409)
  })
  it("lets only the receiver accept and creates a symmetric friendship", async () => {
    const pending = await prisma.friendRequest.findFirstOrThrow({ where: { senderId: ids.alice, receiverId: ids.bob } })
    await request(createApp()).post(`/api/v1/friend-requests/${pending.id}/accept`).set(auth(tokens.alice!)).send({}).expect(403)
    await request(createApp()).post(`/api/v1/friend-requests/${pending.id}/accept`).set(auth(tokens.bob!)).send({ alias: "Alice" }).expect(200)
    expect(await prisma.friendship.count({ where: { OR: [{ userId: ids.alice, friendId: ids.bob }, { userId: ids.bob, friendId: ids.alice }] } })).toBe(2)
  })
  it("supports remarks, favorite, special follow and blacklist", async () => {
    await request(createApp()).patch(`/api/v1/contacts/${ids.alice}`).set(auth(tokens.bob!)).send({ alias: "产品负责人", tags: ["产品"], isFavorite: true }).expect(200)
    await request(createApp()).put(`/api/v1/contacts/${ids.alice}/follow`).set(auth(tokens.bob!)).send({ enabled: true }).expect(200)
    const contacts = await request(createApp()).get("/api/v1/contacts").set(auth(tokens.bob!)).expect(200)
    expect(contacts.body.data.items[0]).toMatchObject({ alias: "产品负责人", isFavorite: true, isSpecialAttention: true })
    await request(createApp()).put(`/api/v1/contacts/${ids.alice}/blacklist`).set(auth(tokens.bob!)).send({ enabled: true, reason: "测试" }).expect(200)
    expect(await prisma.friendship.count({ where: { OR: [{ userId: ids.alice, friendId: ids.bob }, { userId: ids.bob, friendId: ids.alice }] } })).toBe(0)
  })
  it("enforces same-department policy", async () => {
    await request(createApp()).patch("/api/v1/admin/contact-policy").set(auth(tokens.admin!)).send({ allowDepartmentFriendship: false }).expect(200)
    await request(createApp()).post("/api/v1/friend-requests").set(auth(tokens.alice!)).send({ userId: ids.carol }).expect(403)
    await request(createApp()).patch("/api/v1/admin/contact-policy").set(auth(tokens.admin!)).send({ allowDepartmentFriendship: true }).expect(200)
  })
  it("allows administrators to handle requests and writes audit logs", async () => {
    const created = await request(createApp()).post("/api/v1/friend-requests").set(auth(tokens.carol!)).send({ userId: ids.bob }).expect(201)
    await request(createApp()).post(`/api/v1/admin/friend-requests/${created.body.data.id}/reject`).set(auth(tokens.admin!)).send({ reason: "风险验证" }).expect(200)
    expect(await prisma.auditLog.count({ where: { action: "contact.request.admin_handle", actorId: ids.admin } })).toBe(1)
  })
  it("imports contacts from CSV with partial failures", async () => {
    const result = await request(createApp()).post("/api/v1/contacts/import").set(auth(tokens.alice!)).send({ csv: "account\ncarol@contact.test\nmissing@contact.test" }).expect(200)
    expect(result.body.data.created).toEqual([ids.carol]); expect(result.body.data.failures).toHaveLength(1)
  })
})
