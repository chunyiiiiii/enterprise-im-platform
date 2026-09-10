import type { RequestHandler } from "express"
import type { PermissionCode, RoleCode } from "../../../shared/contracts.js"
import { forbidden } from "../http/errors.js"
import { requireAuthContext } from "./auth.js"

export function requirePermission(...requiredPermissions: PermissionCode[]): RequestHandler {
  return (request, _response, next) => {
    const auth = requireAuthContext(request)
    const missingPermissions = requiredPermissions.filter(
      (permission) => !auth.permissions.includes(permission),
    )
    if (missingPermissions.length > 0) {
      throw forbidden("没有执行该操作所需的权限", { requiredPermissions, missingPermissions })
    }
    next()
  }
}

export function requireAnyRole(...allowedRoles: RoleCode[]): RequestHandler {
  return (request, _response, next) => {
    const auth = requireAuthContext(request)
    if (!auth.roles.some((role) => allowedRoles.includes(role))) {
      throw forbidden("该接口仅允许管理员访问", { allowedRoles })
    }
    next()
  }
}

export const requireAdministrator = requireAnyRole(
  "SUPER_ADMIN",
  "OPERATION_ADMIN",
  "SECURITY_AUDITOR",
  "READONLY_OPERATOR",
)
