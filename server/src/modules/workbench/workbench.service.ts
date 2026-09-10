import type { WorkbenchAppDTO } from "../../../../shared/contracts.js"
import { prisma } from "../../db.js"

function safeConfig(value: string): Record<string, unknown> { try { const parsed = JSON.parse(value) as unknown; return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {} } catch { return {} } }

export async function listWorkbenchApps(userId: string, enterpriseId: string, roles: string[]): Promise<WorkbenchAppDTO[]> {
  const departments = await prisma.departmentMember.findMany({ where: { userId }, select: { departmentId: true } })
  const departmentIds = departments.map((item) => item.departmentId)
  const apps = await prisma.workbenchApp.findMany({
    where: {
      enterpriseId,
      enabled: true,
      OR: [
        { scopes: { none: {} } },
        { scopes: { some: { scopeType: "all" } } },
        { scopes: { some: { scopeType: "user", userId } } },
        { scopes: { some: { scopeType: "department", departmentId: { in: departmentIds } } } },
        { scopes: { some: { scopeType: "role", roleCode: { in: roles } } } },
      ],
    },
    orderBy: [{ order: "asc" }, { name: "asc" }],
  })
  return apps.map((app) => ({ id: app.id, name: app.name, iconUrl: app.iconUrl, url: app.url, order: app.order, config: safeConfig(app.configJson) }))
}
