import { hash } from "bcryptjs"
import request from "supertest"
import { beforeAll, describe, expect, it } from "vitest"
import { createApp } from "../src/app.js"
import { prisma } from "../src/db.js"
import { createExpiredAccessTokenForTest } from "../src/modules/auth/auth.service.js"

const enterpriseId = "auth-test-enterprise"
const password = "Password123!"
const users = {
  normal: { id: "auth-user-normal", username: "normal", phone: "13900000001", email: "normal@test.local" },
  super: { id: "auth-user-super", username: "super", phone: "13900000002", email: "super@test.local" },
  operation: { id: "auth-user-operation", username: "operation", phone: "13900000003", email: "operation@test.local" },
  security: { id: "auth-user-security", username: "security", phone: "13900000004", email: "security@test.local" },
  readonly: { id: "auth-user-readonly", username: "readonly", phone: "13900000005", email: "readonly@test.local" },
} as const

async function seedAuthenticationFixtures() {
  await prisma.enterprise.deleteMany()
  const passwordHash = await hash(password, 4)
  await prisma.enterprise.create({
    data: {
      id: enterpriseId,
      code: "AUTH-TEST",
      name: "认证测试企业",
      users: {
        create: Object.values(users).map((user) => ({ ...user, passwordHash, name: user.username })),
      },
    },
  })

  const roleDefinitions = [
    {
      code: "SUPER_ADMIN",
      userId: users.super.id,
      permissions: ["dashboard:read", "organization:write", "message:audit", "system:write"],
    },
    {
      code: "OPERATION_ADMIN",
      userId: users.operation.id,
      permissions: ["dashboard:read", "organization:write"],
    },
    {
      code: "SECURITY_AUDITOR",
      userId: users.security.id,
      permissions: ["dashboard:read", "message:audit"],
    },
    {
      code: "READONLY_OPERATOR",
      userId: users.readonly.id,
      permissions: ["dashboard:read"],
    },
  ]

  for (const role of roleDefinitions) {
    await prisma.adminRole.create({
      data: {
        enterpriseId,
        code: role.code,
        name: role.code,
        permissions: { create: role.permissions.map((permission) => ({ permission })) },
        userRoles: { create: { userId: role.userId } },
      },
    })
  }
}

function passwordLogin(account: string, loginPassword = password) {
  return request(createApp())
    .post("/api/v1/auth/login/password")
    .set("X-Device-Id", "vitest-browser")
    .send({ account, password: loginPassword })
}

describe("authentication and RBAC", () => {
  beforeAll(seedAuthenticationFixtures)

  it("logs in with a password, persists a session and reads /me", async () => {
    const login = await passwordLogin(users.normal.email).expect(200)
    expect(login.body.data).toMatchObject({
      user: { id: users.normal.id, email: users.normal.email },
      roles: [],
      permissions: [],
      isFirstLogin: true,
      tokens: { expiresIn: 900 },
    })
    expect(login.body.data.tokens.accessToken).toEqual(expect.any(String))
    expect(login.body.data.tokens.refreshToken).toEqual(expect.any(String))

    const me = await request(createApp())
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${login.body.data.tokens.accessToken}`)
      .expect(200)
    expect(me.body.data.user.id).toBe(users.normal.id)
    expect(await prisma.sessionToken.count({ where: { userId: users.normal.id, revokedAt: null } })).toBe(1)
  })

  it("rejects an incorrect password without exposing which credential failed", async () => {
    const response = await passwordLogin(users.normal.email, "WrongPassword!").expect(401)
    expect(response.body.error).toMatchObject({
      code: "AUTH_INVALID_CREDENTIALS",
      message: "账号或凭据不正确",
    })
  })

  it("requests a verification code with countdown data and consumes it once", async () => {
    const codeResponse = await request(createApp())
      .post("/api/v1/auth/code/request")
      .send({ phone: users.normal.phone, purpose: "login" })
      .expect(200)
    expect(codeResponse.body.data).toMatchObject({ expiresIn: 300, retryAfter: 60 })
    expect(codeResponse.body.data.debugCode).toMatch(/^\d{6}$/)

    const login = await request(createApp())
      .post("/api/v1/auth/login/code")
      .send({ phone: users.normal.phone, verificationCode: codeResponse.body.data.debugCode })
      .expect(200)
    expect(login.body.data.user.id).toBe(users.normal.id)

    await request(createApp())
      .post("/api/v1/auth/login/code")
      .send({ phone: users.normal.phone, verificationCode: codeResponse.body.data.debugCode })
      .expect(401)
  })

  it("rejects missing and expired access tokens", async () => {
    await request(createApp()).get("/api/v1/auth/me").expect(401)
    const expiredToken = createExpiredAccessTokenForTest(users.normal.id, enterpriseId)
    const expired = await request(createApp())
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`)
      .expect(401)
    expect(expired.body.error.code).toBe("AUTH_TOKEN_EXPIRED")
  })

  it("rotates refresh tokens and rejects reuse of the old token", async () => {
    const login = await passwordLogin(users.normal.username).expect(200)
    const oldRefreshToken = login.body.data.tokens.refreshToken as string
    const refreshed = await request(createApp())
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: oldRefreshToken })
      .expect(200)
    expect(refreshed.body.data.tokens.refreshToken).not.toBe(oldRefreshToken)

    await request(createApp())
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${login.body.data.tokens.accessToken}`)
      .expect(401)

    await request(createApp())
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: oldRefreshToken })
      .expect(401)
  })

  it("revokes the refresh session on logout", async () => {
    const login = await passwordLogin(users.normal.email).expect(200)
    const refreshToken = login.body.data.tokens.refreshToken as string
    await request(createApp()).post("/api/v1/auth/logout").send({ refreshToken }).expect(200)
    await request(createApp())
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${login.body.data.tokens.accessToken}`)
      .expect(401)
    await request(createApp()).post("/api/v1/auth/refresh").send({ refreshToken }).expect(401)
  })

  it("blocks normal users from administrator endpoints", async () => {
    const login = await passwordLogin(users.normal.email).expect(200)
    const response = await request(createApp())
      .get("/api/v1/auth/admin-session")
      .set("Authorization", `Bearer ${login.body.data.tokens.accessToken}`)
      .expect(403)
    expect(response.body.error.code).toBe("PERMISSION_DENIED")
  })

  it("returns distinct permissions for all four administrator roles", async () => {
    const [superAdmin, operation, security, readonly] = await Promise.all([
      passwordLogin(users.super.email),
      passwordLogin(users.operation.email),
      passwordLogin(users.security.email),
      passwordLogin(users.readonly.email),
    ])

    expect(superAdmin.body.data.permissions).toEqual([
      "dashboard:read",
      "message:audit",
      "organization:write",
      "system:write",
    ])
    expect(operation.body.data.permissions).toEqual(["dashboard:read", "organization:write"])
    expect(security.body.data.permissions).toEqual(["dashboard:read", "message:audit"])
    expect(readonly.body.data.permissions).toEqual(["dashboard:read"])

    for (const response of [superAdmin, operation, security, readonly]) {
      await request(createApp())
        .get("/api/v1/auth/admin-session")
        .set("Authorization", `Bearer ${response.body.data.tokens.accessToken}`)
        .expect(200)
    }
  })

  it("describes password, code, SSO and WebAuthn capabilities", async () => {
    const response = await request(createApp()).get("/api/v1/auth/capabilities").expect(200)
    expect(response.body.data).toMatchObject({
      password: { enabled: true, configured: true },
      verificationCode: { enabled: true, configured: true },
      sso: { enabled: false, configured: false },
      webAuthn: { enabled: false, configured: false },
    })
  })
})
