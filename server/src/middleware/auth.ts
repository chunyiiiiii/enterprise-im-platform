import type { Request, RequestHandler } from "express"
import type { PermissionCode, RoleCode } from "../../../shared/contracts.js"
import { unauthorized } from "../http/errors.js"
import { authenticateAccessToken } from "../modules/auth/auth.service.js"

export interface AuthContext {
  userId: string
  enterpriseId: string
  sessionId: string
  roles: RoleCode[]
  permissions: PermissionCode[]
}

type AuthenticatedRequest = Request & { auth?: AuthContext }

export const authenticate: RequestHandler = async (request, _response, next) => {
  const authorization = request.header("Authorization")
  const [scheme, token] = authorization?.split(" ") ?? []
  if (scheme?.toLowerCase() !== "bearer" || !token) {
    throw unauthorized()
  }

  ;(request as AuthenticatedRequest).auth = await authenticateAccessToken(token)
  next()
}

export function requireAuthContext(request: Request) {
  const auth = (request as AuthenticatedRequest).auth
  if (!auth) {
    throw unauthorized()
  }
  return auth
}
