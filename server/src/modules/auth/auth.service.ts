import { createHmac, randomBytes, randomInt, randomUUID } from "node:crypto"
import { compare } from "bcryptjs"
import jwt, { type JwtPayload } from "jsonwebtoken"
import type {
  AuthCapabilitiesDTO,
  CurrentSessionDTO,
  LoginResponseDTO,
  PermissionCode,
  RoleCode,
  UserDTO,
  UserPresence,
  VerificationCodeResponse,
} from "../../../../shared/contracts.js"
import { ROLE_CODES } from "../../../../shared/contracts.js"
import { config } from "../../config.js"
import { prisma } from "../../db.js"
import { createHttpError, unauthorized } from "../../http/errors.js"

const ACCESS_TOKEN_ISSUER = "im-server"
const ACCESS_TOKEN_AUDIENCE = "im-web"
const VERIFICATION_CODE_RETRY_SECONDS = 60

const authenticationInclude = {
  profile: true,
  departmentMemberships: { select: { departmentId: true } },
  _count: { select: { devices: true } },
  adminUserRoles: {
    include: { role: { include: { permissions: true } } },
  },
} as const

type AuthenticationUser = NonNullable<Awaited<ReturnType<typeof findAuthenticationUserById>>>

export interface AccessTokenPayload extends JwtPayload {
  sub: string
  enterpriseId: string
  sessionId: string
  type: "access"
}

function refreshTokenHash(token: string) {
  return createHmac("sha256", config.jwtRefreshSecret).update(token).digest("hex")
}

function verificationCodeHash(phone: string, code: string) {
  return createHmac("sha256", config.jwtRefreshSecret)
    .update(`verification:${phone}:${code}`)
    .digest("hex")
}

function isRoleCode(code: string): code is RoleCode {
  return (ROLE_CODES as readonly string[]).includes(code)
}

function mapUser(user: AuthenticationUser): UserDTO {
  const presence: UserPresence = ["online", "offline", "busy", "away"].includes(user.presence)
    ? (user.presence as UserPresence)
    : "offline"

  return {
    id: user.id,
    enterpriseId: user.enterpriseId,
    departmentIds: user.departmentMemberships.map(({ departmentId }) => departmentId),
    name: user.name,
    avatarUrl: user.avatarUrl,
    phone: user.phone,
    email: user.email,
    employeeNumber: user.employeeNumber,
    jobTitle: user.profile?.jobTitle ?? null,
    region: user.profile?.region ?? null,
    shortNumber: user.profile?.shortNumber ?? null,
    signature: user.profile?.signature ?? null,
    presence,
    accountStatus: user.status === "active" ? "active" : user.status === "locked" ? "locked" : "disabled",
    isOfficial: user.isOfficial,
    isRobot: user.isRobot,
    deviceCount: user._count.devices,
    multiDeviceEnabled: user.multiDeviceEnabled,
    maxDevices: user.maxDevices,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  }
}

function mapCurrentSession(user: AuthenticationUser): CurrentSessionDTO {
  const roles = user.adminUserRoles
    .map(({ role }) => role.code)
    .filter(isRoleCode)
  const permissions = [
    ...new Set(
      user.adminUserRoles.flatMap(({ role }) =>
        role.permissions.map(({ permission }) => permission as PermissionCode),
      ),
    ),
  ].sort()

  return { user: mapUser(user), roles, permissions }
}

function assertLoginAllowed(user: AuthenticationUser | null): asserts user is AuthenticationUser {
  if (!user || user.deletedAt || user.status !== "active" || !user.loginEnabled) {
    throw createHttpError({
      code: "AUTH_INVALID_CREDENTIALS",
      message: "账号或凭据不正确",
      status: 401,
    })
  }
}

async function findAuthenticationUserById(userId: string) {
  return prisma.user.findUnique({ where: { id: userId }, include: authenticationInclude })
}

async function findAuthenticationUserByAccount(account: string) {
  const normalizedAccount = account.trim().toLowerCase()
  return prisma.user.findFirst({
    where: {
      OR: [
        { username: normalizedAccount },
        { phone: normalizedAccount },
        { email: normalizedAccount },
      ],
    },
    include: authenticationInclude,
  })
}

function signAccessToken(
  user: AuthenticationUser,
  sessionId: string,
  expiresIn = config.accessTokenTtlSeconds,
) {
  return jwt.sign(
    { enterpriseId: user.enterpriseId, sessionId, type: "access" },
    config.jwtAccessSecret,
    {
      algorithm: "HS256",
      audience: ACCESS_TOKEN_AUDIENCE,
      expiresIn,
      issuer: ACCESS_TOKEN_ISSUER,
      jwtid: randomUUID(),
      subject: user.id,
    },
  )
}

async function issueTokenPair(user: AuthenticationUser, deviceId?: string) {
  const refreshToken = randomBytes(48).toString("base64url")
  const expiresAt = new Date(Date.now() + config.refreshTokenTtlDays * 24 * 60 * 60 * 1_000)
  const normalizedDeviceId = deviceId?.trim() || null
  const session = await prisma.$transaction(async (transaction) => {
    if (normalizedDeviceId) {
      const existingDevice = await transaction.device.findUnique({
        where: { userId_deviceId: { userId: user.id, deviceId: normalizedDeviceId } },
      })
      const deviceCount = await transaction.device.count({ where: { userId: user.id } })
      if (!existingDevice && deviceCount >= user.maxDevices) {
        throw createHttpError({
          code: "STATE_CONFLICT",
          message: `已达到 ${user.maxDevices} 台设备的登录上限`,
          status: 409,
          details: { maxDevices: user.maxDevices },
        })
      }
      if (!user.multiDeviceEnabled) {
        await transaction.sessionToken.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: new Date() },
        })
      }
      await transaction.device.upsert({
        where: { userId_deviceId: { userId: user.id, deviceId: normalizedDeviceId } },
        create: {
          userId: user.id,
          deviceId: normalizedDeviceId,
          name: "Web 浏览器",
          platform: "web",
          lastActiveAt: new Date(),
        },
        update: { lastActiveAt: new Date() },
      })
    }
    return transaction.sessionToken.create({
      data: {
        userId: user.id,
        deviceId: normalizedDeviceId,
        tokenHash: refreshTokenHash(refreshToken),
        expiresAt,
      },
    })
  })

  return {
    accessToken: signAccessToken(user, session.id),
    refreshToken,
    expiresIn: config.accessTokenTtlSeconds,
  }
}

async function finishLogin(user: AuthenticationUser, deviceId?: string): Promise<LoginResponseDTO> {
  const existingSessionCount = await prisma.sessionToken.count({ where: { userId: user.id } })
  const tokens = await issueTokenPair(user, deviceId)
  return { ...mapCurrentSession(user), tokens, isFirstLogin: existingSessionCount === 0 }
}

export async function loginWithPassword(account: string, password: string, deviceId?: string) {
  const user = await findAuthenticationUserByAccount(account)
  assertLoginAllowed(user)
  if (!(await compare(password, user.passwordHash))) {
    throw createHttpError({
      code: "AUTH_INVALID_CREDENTIALS",
      message: "账号或凭据不正确",
      status: 401,
    })
  }
  return finishLogin(user, deviceId)
}

export async function requestVerificationCode(
  phone: string,
  purpose: string,
): Promise<VerificationCodeResponse> {
  const recentCode = await prisma.verificationCode.findFirst({
    where: { phone, purpose, createdAt: { gt: new Date(Date.now() - VERIFICATION_CODE_RETRY_SECONDS * 1_000) } },
    orderBy: { createdAt: "desc" },
  })
  if (recentCode) {
    const retryAfter = Math.max(
      1,
      VERIFICATION_CODE_RETRY_SECONDS - Math.floor((Date.now() - recentCode.createdAt.getTime()) / 1_000),
    )
    throw createHttpError({
      code: "RATE_LIMITED",
      message: `请在 ${retryAfter} 秒后重新获取验证码`,
      status: 429,
      details: { retryAfter },
    })
  }

  if (purpose === "login") {
    const user = await prisma.user.findUnique({ where: { phone } })
    if (!user || user.deletedAt || user.status !== "active" || !user.loginEnabled) {
      throw createHttpError({
        code: "AUTH_INVALID_CREDENTIALS",
        message: "该手机号暂时无法登录",
        status: 401,
      })
    }
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
  const expiresAt = new Date(Date.now() + config.verificationCodeTtlSeconds * 1_000)
  await prisma.verificationCode.create({
    data: { phone, purpose, codeHash: verificationCodeHash(phone, code), expiresAt },
  })

  return {
    expiresIn: config.verificationCodeTtlSeconds,
    retryAfter: VERIFICATION_CODE_RETRY_SECONDS,
    ...(config.isProduction ? {} : { debugCode: code }),
  }
}

export async function loginWithVerificationCode(
  phone: string,
  verificationCode: string,
  deviceId?: string,
) {
  const code = await prisma.verificationCode.findFirst({
    where: { phone, purpose: "login", consumedAt: null },
    orderBy: { createdAt: "desc" },
  })
  const invalid = !code || code.expiresAt <= new Date() || code.codeHash !== verificationCodeHash(phone, verificationCode)
  if (invalid) {
    if (code) {
      await prisma.verificationCode.update({
        where: { id: code.id },
        data: { attempts: { increment: 1 }, ...(code.attempts >= 4 ? { consumedAt: new Date() } : {}) },
      })
    }
    throw createHttpError({
      code: "AUTH_INVALID_CREDENTIALS",
      message: "验证码错误或已过期",
      status: 401,
    })
  }

  const user = await prisma.user.findUnique({ where: { phone }, include: authenticationInclude })
  assertLoginAllowed(user)
  await prisma.verificationCode.update({ where: { id: code.id }, data: { consumedAt: new Date() } })
  return finishLogin(user, deviceId)
}

export async function refreshSession(rawRefreshToken: string, deviceId?: string) {
  const tokenHash = refreshTokenHash(rawRefreshToken)
  const session = await prisma.sessionToken.findUnique({ where: { tokenHash } })
  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    throw unauthorized("登录会话已失效，请重新登录")
  }

  const user = await findAuthenticationUserById(session.userId)
  assertLoginAllowed(user)
  const revoked = await prisma.sessionToken.updateMany({
    where: { id: session.id, revokedAt: null },
    data: { revokedAt: new Date() },
  })
  if (revoked.count !== 1) {
    throw unauthorized("登录会话已失效，请重新登录")
  }

  const tokens = await issueTokenPair(user, deviceId ?? session.deviceId ?? undefined)
  return { ...mapCurrentSession(user), tokens, isFirstLogin: false }
}

export async function logoutSession(rawRefreshToken: string) {
  await prisma.sessionToken.updateMany({
    where: { tokenHash: refreshTokenHash(rawRefreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  })
}

export async function getCurrentSession(userId: string) {
  const user = await findAuthenticationUserById(userId)
  assertLoginAllowed(user)
  return mapCurrentSession(user)
}

export async function authenticateAccessToken(rawAccessToken: string) {
  let payload: string | JwtPayload
  try {
    payload = jwt.verify(rawAccessToken, config.jwtAccessSecret, {
      algorithms: ["HS256"],
      audience: ACCESS_TOKEN_AUDIENCE,
      issuer: ACCESS_TOKEN_ISSUER,
    })
  } catch (error) {
    const expired = error instanceof jwt.TokenExpiredError
    throw createHttpError({
      code: expired ? "AUTH_TOKEN_EXPIRED" : "AUTH_REQUIRED",
      message: expired ? "登录凭据已过期" : "登录凭据无效",
      status: 401,
    })
  }

  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    typeof payload.enterpriseId !== "string" ||
    typeof payload.sessionId !== "string" ||
    payload.type !== "access"
  ) {
    throw unauthorized("登录凭据无效")
  }

  const activeSession = await prisma.sessionToken.findFirst({
    where: {
      id: payload.sessionId,
      userId: payload.sub,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: { id: true },
  })
  if (!activeSession) {
    throw unauthorized("登录会话已失效，请重新登录")
  }

  const session = await getCurrentSession(payload.sub)
  return { userId: session.user.id, enterpriseId: session.user.enterpriseId, sessionId: payload.sessionId, roles: session.roles, permissions: session.permissions }
}

export function createExpiredAccessTokenForTest(userId: string, enterpriseId: string) {
  if (config.nodeEnv !== "test") {
    throw new Error("Expired test tokens are only available during tests")
  }
  return jwt.sign(
    { enterpriseId, sessionId: "expired-test-session", type: "access" },
    config.jwtAccessSecret,
    { algorithm: "HS256", audience: ACCESS_TOKEN_AUDIENCE, expiresIn: -1, issuer: ACCESS_TOKEN_ISSUER, subject: userId },
  )
}

export function getAuthCapabilities(): AuthCapabilitiesDTO {
  return {
    password: { enabled: true, configured: true, message: "支持用户名、手机号或邮箱加密码登录" },
    verificationCode: { enabled: true, configured: true, message: "本地环境会返回 debugCode，生产环境需接入短信网关" },
    sso: { enabled: false, configured: false, message: "尚未配置企业 SSO 身份提供方" },
    webAuthn: { enabled: false, configured: false, message: "尚未配置 WebAuthn 域名和凭据服务" },
  }
}
