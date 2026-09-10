import { Router } from "express"
import { sendSuccess } from "../../http/response.js"
import { authenticate, requireAuthContext } from "../../middleware/auth.js"
import { requireAdministrator } from "../../middleware/rbac.js"
import {
  getAuthCapabilities,
  getCurrentSession,
  loginWithPassword,
  loginWithVerificationCode,
  logoutSession,
  refreshSession,
  requestVerificationCode,
} from "./auth.service.js"
import {
  passwordLoginSchema,
  refreshTokenSchema,
  verificationCodeLoginSchema,
  verificationCodeRequestSchema,
} from "./auth.schemas.js"

export const authRouter = Router()

function getDeviceId(headerValue: string | undefined) {
  return headerValue?.trim().slice(0, 128) || undefined
}

authRouter.get("/capabilities", (_request, response) => {
  return sendSuccess(response, getAuthCapabilities())
})

authRouter.post("/code/request", async (request, response) => {
  const input = verificationCodeRequestSchema.parse(request.body)
  return sendSuccess(response, await requestVerificationCode(input.phone, input.purpose))
})

authRouter.post("/login/password", async (request, response) => {
  const input = passwordLoginSchema.parse(request.body)
  const result = await loginWithPassword(
    input.account,
    input.password,
    getDeviceId(request.header("X-Device-Id")),
  )
  return sendSuccess(response, result)
})

authRouter.post("/login/code", async (request, response) => {
  const input = verificationCodeLoginSchema.parse(request.body)
  const result = await loginWithVerificationCode(
    input.phone,
    input.verificationCode,
    getDeviceId(request.header("X-Device-Id")),
  )
  return sendSuccess(response, result)
})

authRouter.post("/refresh", async (request, response) => {
  const input = refreshTokenSchema.parse(request.body)
  return sendSuccess(
    response,
    await refreshSession(input.refreshToken, getDeviceId(request.header("X-Device-Id"))),
  )
})

authRouter.post("/logout", async (request, response) => {
  const input = refreshTokenSchema.parse(request.body)
  await logoutSession(input.refreshToken)
  return sendSuccess(response, { loggedOut: true })
})

authRouter.get("/me", authenticate, async (request, response) => {
  const auth = requireAuthContext(request)
  return sendSuccess(response, await getCurrentSession(auth.userId))
})

authRouter.get("/admin-session", authenticate, requireAdministrator, (request, response) => {
  const auth = requireAuthContext(request)
  return sendSuccess(response, {
    userId: auth.userId,
    enterpriseId: auth.enterpriseId,
    roles: auth.roles,
    permissions: auth.permissions,
  })
})
