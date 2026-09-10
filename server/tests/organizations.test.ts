import { hash } from "bcryptjs"
import request from "supertest"
import { beforeAll, describe, expect, it } from "vitest"
import { createApp } from "../src/app.js"
import { prisma } from "../src/db.js"

const enterpriseId = "organization-test-enterprise"
const password = "Password123!"
const ids = {
  root: "organization-department-root",
  product: "organization-department-product",
  engineering: "organization-department-engineering",
  normal: "organization-user-normal",
  admin: "organization-user-admin",
} as const

async function seedOrganizationFixtures() {
  await prisma.enterprise.deleteMany()
  const passwordHash = await hash(password, 4)
  await prisma.enterprise.create({
    data: {
      id: enterpriseId,
      code: "ORG-TEST",
      name: "组织测试企业",
      departments: {
        create: [
          { id: ids.root, name: "总部", order: 0 },
          { id: ids.product, name: "产品部", parentId: ids.root, order: 10 },
          { id: ids.engineering, name: "研发部", parentId: ids.root, order: 20 },
        ],
      },
      users: {
        create: [
          {
            id: ids.normal,
            username: "orgnormal",
            phone: "13700000001",
            email: "normal@organization.test",
            passwordHash,
            name: "普通成员",
            presence: "online",
            profile: { create: { jobTitle: "产品经理", signature: "组织测试成员" } },
            devices: {
              create: { deviceId: "organization-device-normal", name: "测试浏览器", platform: "web" },
            },
            departmentMemberships: {
              create: [
                { departmentId: ids.product, jobTitle: "产品经理", isPrimary: true, canBroadcast: true },
                { departmentId: ids.engineering, jobTitle: "项目成员", canViewDepartment: true },
              ],
            },
          },
          {
            id: ids.admin,
            username: "orgadmin",
            phone: "13700000002",
            email: "admin@organization.test",
            passwordHash,
            name: "组织管理员",
            profile: { create: { jobTitle: "组织管理员" } },
            departmentMemberships: {
              create: { departmentId: ids.root, jobTitle: "组织管理员", isPrimary: true },
            },
          },
        ],
      },
    },
  })
  await prisma.adminRole.create({
    data: {
      enterpriseId,
      code: "SUPER_ADMIN",
      name: "组织测试管理员",
      permissions: {
        create: ["organization:read", "organization:write", "user:disable"].map((permission) => ({ permission })),
      },
      userRoles: { create: { userId: ids.admin } },
    },
  })
}

async function login(email: string) {
  const response = await request(createApp())
    .post("/api/v1/auth/login/password")
    .set("X-Device-Id", `device-${email}`)
    .send({ account: email, password })
    .expect(200)
  return response.body.data.tokens.accessToken as string
}

function authorized(token: string) {
  return { Authorization: `Bearer ${token}` }
}

describe("enterprise organization management", () => {
  beforeAll(seedOrganizationFixtures)

  it("serves the enterprise tree, paths, members, devices and search to authenticated users", async () => {
    const token = await login("normal@organization.test")
    const enterprise = await request(createApp())
      .get("/api/v1/organization/enterprise")
      .set(authorized(token))
      .expect(200)
    expect(enterprise.body.data).toMatchObject({ code: "ORG-TEST", name: "组织测试企业", memberCount: 2 })

    const tree = await request(createApp())
      .get("/api/v1/organization/departments")
      .set(authorized(token))
      .expect(200)
    expect(tree.body.data).toHaveLength(1)
    expect(tree.body.data[0]).toMatchObject({
      id: ids.root,
      memberCount: 2,
      children: [
        { id: ids.product, memberCount: 1 },
        { id: ids.engineering, memberCount: 1 },
      ],
    })

    const members = await request(createApp())
      .get(`/api/v1/organization/departments/${ids.product}/members`)
      .set(authorized(token))
      .expect(200)
    expect(members.body.data.items[0]).toMatchObject({
      user: { id: ids.normal, presence: "online", deviceCount: 2 },
      isPrimary: true,
      canBroadcast: true,
    })

    const search = await request(createApp())
      .get("/api/v1/organization/search?keyword=产品")
      .set(authorized(token))
      .expect(200)
    expect(search.body.data.departments[0].path.map(({ name }: { name: string }) => name)).toEqual(["总部", "产品部"])
    expect(search.body.data.members[0].user.id).toBe(ids.normal)

    const profile = await request(createApp())
      .get(`/api/v1/organization/users/${ids.normal}`)
      .set(authorized(token))
      .expect(200)
    expect(profile.body.data).toMatchObject({
      user: { id: ids.normal, jobTitle: "产品经理", signature: "组织测试成员" },
    })
    expect(profile.body.data.memberships).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ departmentId: ids.product, isPrimary: true }),
      ]),
    )
  })

  it("requires authentication and blocks ordinary users from administrator writes", async () => {
    await request(createApp()).get("/api/v1/organization/departments").expect(401)
    const normalToken = await login("normal@organization.test")
    await request(createApp())
      .post("/api/v1/admin/departments")
      .set(authorized(normalToken))
      .send({ name: "越权部门" })
      .expect(403)
  })

  it("updates enterprise data and records an audit log", async () => {
    const adminToken = await login("admin@organization.test")
    const response = await request(createApp())
      .patch("/api/v1/admin/enterprise")
      .set(authorized(adminToken))
      .send({ name: "组织测试企业（已更新）", logoUrl: "https://example.com/logo.png" })
      .expect(200)
    expect(response.body.data.name).toBe("组织测试企业（已更新）")
    await expect(
      prisma.auditLog.count({ where: { enterpriseId, action: "enterprise.update", actorId: ids.admin } }),
    ).resolves.toBe(1)
  })

  it("creates, moves and orders departments while preventing cycles", async () => {
    const adminToken = await login("admin@organization.test")
    const created = await request(createApp())
      .post("/api/v1/admin/departments")
      .set(authorized(adminToken))
      .send({ name: "测试组", parentId: ids.engineering, order: 30 })
      .expect(201)
    const departmentId = created.body.data.id as string

    const moved = await request(createApp())
      .patch(`/api/v1/admin/departments/${departmentId}`)
      .set(authorized(adminToken))
      .send({ name: "质量保障组", parentId: ids.product, order: 5 })
      .expect(200)
    expect(moved.body.data.path.map(({ name }: { name: string }) => name)).toEqual(["组织测试企业（已更新）", "产品部", "质量保障组"])

    await request(createApp())
      .patch(`/api/v1/admin/departments/${ids.product}`)
      .set(authorized(adminToken))
      .send({ parentId: departmentId })
      .expect(400)

    await request(createApp())
      .delete(`/api/v1/admin/departments/${departmentId}`)
      .set(authorized(adminToken))
      .expect(200)
  })

  it("rejects deleting departments that still contain members or children", async () => {
    const adminToken = await login("admin@organization.test")
    const response = await request(createApp())
      .delete(`/api/v1/admin/departments/${ids.root}`)
      .set(authorized(adminToken))
      .expect(409)
    expect(response.body.error.details).toMatchObject({ children: 2 })
  })

  it("creates and edits a multi-department member with one primary department and device policy", async () => {
    const adminToken = await login("admin@organization.test")
    const created = await request(createApp())
      .post("/api/v1/admin/users")
      .set(authorized(adminToken))
      .send({
        username: "newmember",
        phone: "13700000003",
        email: "new@organization.test",
        password,
        name: "新增成员",
        employeeNumber: "T1003",
        jobTitle: "测试工程师",
        shortNumber: "7003",
        multiDeviceEnabled: false,
        maxDevices: 1,
        memberships: [
          { departmentId: ids.engineering, jobTitle: "测试工程师", isPrimary: true },
          { departmentId: ids.product, jobTitle: "项目支持", isPrimary: false, canBroadcast: true },
        ],
      })
      .expect(201)
    const userId = created.body.data.user.id as string
    expect(created.body.data).toMatchObject({
      user: { multiDeviceEnabled: false, maxDevices: 1 },
      memberships: [{ departmentId: ids.engineering, isPrimary: true }, { departmentId: ids.product, isPrimary: false }],
    })

    const updated = await request(createApp())
      .patch(`/api/v1/admin/users/${userId}`)
      .set(authorized(adminToken))
      .send({
        name: "更新成员",
        signature: "资料已经更新",
        multiDeviceEnabled: true,
        maxDevices: 4,
        memberships: [{ departmentId: ids.product, jobTitle: "质量负责人", isPrimary: true, isDepartmentManager: true }],
      })
      .expect(200)
    expect(updated.body.data).toMatchObject({
      user: { name: "更新成员", signature: "资料已经更新", maxDevices: 4 },
      memberships: [{ departmentId: ids.product, isPrimary: true, isDepartmentManager: true }],
    })

    await request(createApp())
      .post("/api/v1/admin/users")
      .set(authorized(adminToken))
      .send({
        username: "invalidprimary",
        phone: "13700000004",
        password,
        name: "无主部门成员",
        memberships: [
          { departmentId: ids.product, isPrimary: false },
          { departmentId: ids.engineering, isPrimary: false },
        ],
      })
      .expect(400)
  })

  it("freezes a member, invalidates their token and restores the account", async () => {
    const [adminToken, normalToken] = await Promise.all([
      login("admin@organization.test"),
      login("normal@organization.test"),
    ])
    await request(createApp())
      .patch(`/api/v1/admin/users/${ids.normal}/status`)
      .set(authorized(adminToken))
      .send({ status: "locked", reason: "安全测试冻结" })
      .expect(200)
    await request(createApp())
      .get("/api/v1/auth/me")
      .set(authorized(normalToken))
      .expect(401)
    await request(createApp())
      .post("/api/v1/auth/login/password")
      .send({ account: "normal@organization.test", password })
      .expect(401)

    await request(createApp())
      .patch(`/api/v1/admin/users/${ids.normal}/status`)
      .set(authorized(adminToken))
      .send({ status: "active", reason: "安全检查完成" })
      .expect(200)
    await login("normal@organization.test")
  })

  it("enforces single-device mode by revoking the previous device session", async () => {
    const adminToken = await login("admin@organization.test")
    await request(createApp())
      .patch(`/api/v1/admin/users/${ids.normal}`)
      .set(authorized(adminToken))
      .send({ multiDeviceEnabled: false, maxDevices: 5 })
      .expect(200)
    const first = await request(createApp())
      .post("/api/v1/auth/login/password")
      .set("X-Device-Id", "single-device-a")
      .send({ account: "normal@organization.test", password })
      .expect(200)
    await request(createApp())
      .post("/api/v1/auth/login/password")
      .set("X-Device-Id", "single-device-b")
      .send({ account: "normal@organization.test", password })
      .expect(200)
    await request(createApp())
      .get("/api/v1/auth/me")
      .set(authorized(first.body.data.tokens.accessToken))
      .expect(401)
  })

  it("imports valid CSV rows and reports invalid rows without losing successes", async () => {
    const adminToken = await login("admin@organization.test")
    const csv = [
      "username,phone,name,department,email,employeeNumber,jobTitle",
      `csvuser,13700000005,CSV成员,${ids.engineering},csv@organization.test,C1005,开发工程师`,
      "baduser,13700000006,错误成员,不存在部门,bad@organization.test,C1006,测试",
    ].join("\n")
    const response = await request(createApp())
      .post("/api/v1/admin/users/import")
      .set(authorized(adminToken))
      .send({ csv, initialPassword: password })
      .expect(200)
    expect(response.body.data.created).toHaveLength(1)
    expect(response.body.data.failures).toEqual([{ row: 3, message: "部门不存在：不存在部门" }])
  })

  it("updates presence and exposes it immediately through department members", async () => {
    const normalToken = await login("normal@organization.test")
    await request(createApp())
      .patch("/api/v1/organization/presence")
      .set(authorized(normalToken))
      .send({ presence: "busy" })
      .expect(200)
    const members = await request(createApp())
      .get(`/api/v1/organization/departments/${ids.product}/members`)
      .set(authorized(normalToken))
      .expect(200)
    const normal = members.body.data.items.find(({ user }: { user: { id: string } }) => user.id === ids.normal)
    expect(normal.user.presence).toBe("busy")
  })
})
