import { Router } from "express"
import { z } from "zod"
import { sendSuccess } from "../../http/response.js"
import { authenticate, requireAuthContext } from "../../middleware/auth.js"
import { requirePermission } from "../../middleware/rbac.js"
import { getRequestId } from "../../middleware/request-id.js"
import {
  createDepartment,
  createOrganizationUser,
  deleteDepartment,
  deleteOrganizationUser,
  getDepartment,
  getEnterprise,
  getOrganizationUser,
  importOrganizationUsers,
  listDepartmentMembers,
  listDepartmentTree,
  listOrganizationUsers,
  searchOrganization,
  updateDepartment,
  updateEnterprise,
  updateOrganizationUser,
  updateOrganizationUserStatus,
  updateOwnPresence,
  type AuditContext,
} from "./organization.service.js"
import {
  csvImportSchema,
  deleteUserSchema,
  departmentCreateSchema,
  departmentUpdateSchema,
  enterpriseUpdateSchema,
  organizationUserCreateSchema,
  organizationUserUpdateSchema,
  paginationSchema,
  presenceUpdateSchema,
  userStatusUpdateSchema,
} from "./organization.schemas.js"

export const organizationRouter = Router()
export const adminOrganizationRouter = Router()

function routeParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "")
}

organizationRouter.use(authenticate)

organizationRouter.get("/enterprise", async (request, response) => {
  const auth = requireAuthContext(request)
  return sendSuccess(response, await getEnterprise(auth.enterpriseId))
})

organizationRouter.get("/departments", async (request, response) => {
  const auth = requireAuthContext(request)
  return sendSuccess(response, await listDepartmentTree(auth.enterpriseId))
})

organizationRouter.get("/departments/:departmentId", async (request, response) => {
  const auth = requireAuthContext(request)
  return sendSuccess(
    response,
    await getDepartment(routeParam(request.params.departmentId), auth.enterpriseId),
  )
})

organizationRouter.get("/departments/:departmentId/members", async (request, response) => {
  const auth = requireAuthContext(request)
  const pagination = paginationSchema.parse(request.query)
  return sendSuccess(
    response,
    await listDepartmentMembers(
      auth.enterpriseId,
      routeParam(request.params.departmentId),
      pagination,
    ),
  )
})

organizationRouter.get("/search", async (request, response) => {
  const auth = requireAuthContext(request)
  const { keyword } = z.object({ keyword: z.string().trim().max(100).default("") }).parse(request.query)
  return sendSuccess(response, await searchOrganization(auth.enterpriseId, keyword))
})

organizationRouter.get("/users/:userId", async (request, response) => {
  const auth = requireAuthContext(request)
  return sendSuccess(
    response,
    await getOrganizationUser(routeParam(request.params.userId), auth.enterpriseId),
  )
})

organizationRouter.patch("/presence", async (request, response) => {
  const auth = requireAuthContext(request)
  const { presence } = presenceUpdateSchema.parse(request.body)
  return sendSuccess(response, await updateOwnPresence(auth.userId, auth.enterpriseId, presence))
})

adminOrganizationRouter.use(authenticate)

function auditContext(request: Parameters<typeof requireAuthContext>[0], response: Parameters<typeof getRequestId>[0]): AuditContext {
  const auth = requireAuthContext(request)
  return {
    actorId: auth.userId,
    enterpriseId: auth.enterpriseId,
    requestId: getRequestId(response),
    ip: request.ip,
  }
}

adminOrganizationRouter.get(
  "/enterprise",
  requirePermission("organization:read"),
  async (request, response) => {
    const auth = requireAuthContext(request)
    return sendSuccess(response, await getEnterprise(auth.enterpriseId))
  },
)

adminOrganizationRouter.patch(
  "/enterprise",
  requirePermission("organization:write"),
  async (request, response) => {
    return sendSuccess(
      response,
      await updateEnterprise(auditContext(request, response), enterpriseUpdateSchema.parse(request.body)),
    )
  },
)

adminOrganizationRouter.get(
  "/departments",
  requirePermission("organization:read"),
  async (request, response) => {
    const auth = requireAuthContext(request)
    return sendSuccess(response, await listDepartmentTree(auth.enterpriseId))
  },
)

adminOrganizationRouter.post(
  "/departments",
  requirePermission("organization:write"),
  async (request, response) => {
    return sendSuccess(
      response,
      await createDepartment(auditContext(request, response), departmentCreateSchema.parse(request.body)),
      201,
    )
  },
)

adminOrganizationRouter.patch(
  "/departments/:departmentId",
  requirePermission("organization:write"),
  async (request, response) => {
    return sendSuccess(
      response,
      await updateDepartment(
        auditContext(request, response),
        routeParam(request.params.departmentId),
        departmentUpdateSchema.parse(request.body),
      ),
    )
  },
)

adminOrganizationRouter.delete(
  "/departments/:departmentId",
  requirePermission("organization:write"),
  async (request, response) => {
    await deleteDepartment(auditContext(request, response), routeParam(request.params.departmentId))
    return sendSuccess(response, { deleted: true })
  },
)

adminOrganizationRouter.get(
  "/users",
  requirePermission("organization:read"),
  async (request, response) => {
    const auth = requireAuthContext(request)
    const pagination = paginationSchema.parse(request.query)
    const status = z.enum(["active", "disabled", "locked"]).optional().parse(request.query.status)
    return sendSuccess(
      response,
      await listOrganizationUsers(auth.enterpriseId, { ...pagination, status }),
    )
  },
)

adminOrganizationRouter.post(
  "/users/import",
  requirePermission("organization:write"),
  async (request, response) => {
    const input = csvImportSchema.parse(request.body)
    return sendSuccess(
      response,
      await importOrganizationUsers(
        auditContext(request, response),
        input.csv,
        input.initialPassword,
      ),
    )
  },
)

adminOrganizationRouter.post(
  "/users",
  requirePermission("organization:write"),
  async (request, response) => {
    return sendSuccess(
      response,
      await createOrganizationUser(
        auditContext(request, response),
        organizationUserCreateSchema.parse(request.body),
      ),
      201,
    )
  },
)

adminOrganizationRouter.patch(
  "/users/:userId/status",
  requirePermission("user:disable"),
  async (request, response) => {
    const input = userStatusUpdateSchema.parse(request.body)
    return sendSuccess(
      response,
      await updateOrganizationUserStatus(
        auditContext(request, response),
        routeParam(request.params.userId),
        input.status,
        input.reason,
      ),
    )
  },
)

adminOrganizationRouter.patch(
  "/users/:userId",
  requirePermission("organization:write"),
  async (request, response) => {
    return sendSuccess(
      response,
      await updateOrganizationUser(
        auditContext(request, response),
        routeParam(request.params.userId),
        organizationUserUpdateSchema.parse(request.body),
      ),
    )
  },
)

adminOrganizationRouter.delete(
  "/users/:userId",
  requirePermission("organization:write"),
  async (request, response) => {
    const input = deleteUserSchema.parse(request.body)
    await deleteOrganizationUser(
      auditContext(request, response),
      routeParam(request.params.userId),
      input.reason,
    )
    return sendSuccess(response, { deleted: true })
  },
)
