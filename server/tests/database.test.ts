import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { createPrismaClient } from "../src/db.js"

const prisma = createPrismaClient(process.env.DATABASE_URL ?? "file:./test.db")

describe("database foundation", () => {
  beforeEach(async () => {
    await prisma.enterprise.deleteMany()
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("connects to SQLite", async () => {
    const result = await prisma.$queryRaw<Array<{ value: bigint }>>`SELECT 1 AS value`

    expect(Number(result[0]?.value)).toBe(1)
  })

  it("enforces unique user accounts", async () => {
    await prisma.enterprise.create({
      data: {
        id: "enterprise-unique",
        name: "唯一约束测试企业",
        code: "unique-test",
      },
    })
    await prisma.user.create({
      data: {
        id: "user-unique-1",
        enterpriseId: "enterprise-unique",
        username: "unique-user",
        phone: "13800000001",
        passwordHash: "test-hash",
        name: "测试用户一",
      },
    })

    await expect(
      prisma.user.create({
        data: {
          id: "user-unique-2",
          enterpriseId: "enterprise-unique",
          username: "unique-user",
          phone: "13800000002",
          passwordHash: "test-hash",
          name: "测试用户二",
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" })
  })

  it("cascades enterprise deletion through users, profiles and departments", async () => {
    await prisma.enterprise.create({
      data: {
        id: "enterprise-cascade",
        name: "级联测试企业",
        code: "cascade-test",
        departments: {
          create: { id: "department-cascade", name: "测试部门", order: 1 },
        },
        users: {
          create: {
            id: "user-cascade",
            username: "cascade-user",
            phone: "13800000003",
            passwordHash: "test-hash",
            name: "级联测试用户",
            profile: { create: { signature: "将被级联删除" } },
          },
        },
      },
    })
    await prisma.departmentMember.create({
      data: {
        departmentId: "department-cascade",
        userId: "user-cascade",
      },
    })

    await prisma.enterprise.delete({ where: { id: "enterprise-cascade" } })

    await expect(prisma.user.count()).resolves.toBe(0)
    await expect(prisma.userProfile.count()).resolves.toBe(0)
    await expect(prisma.department.count()).resolves.toBe(0)
    await expect(prisma.departmentMember.count()).resolves.toBe(0)
  })

  it("persists committed data after the database client restarts", async () => {
    const databaseUrl = process.env.DATABASE_URL ?? "file:./test.db"
    const firstClient = createPrismaClient(databaseUrl)
    await firstClient.enterprise.create({
      data: { id: "enterprise-restart", name: "重启持久化企业", code: "restart-test" },
    })
    await firstClient.$disconnect()

    const restartedClient = createPrismaClient(databaseUrl)
    await expect(restartedClient.enterprise.findUnique({ where: { id: "enterprise-restart" } }))
      .resolves.toMatchObject({ name: "重启持久化企业", code: "restart-test" })
    await restartedClient.enterprise.delete({ where: { id: "enterprise-restart" } })
    await restartedClient.$disconnect()
  })
})
