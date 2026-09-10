import { describe, expect, it } from "vitest"
import type { PermissionCode } from "@shared/contracts"
import { getVisibleAdminMenuItems } from "../src-admin/admin-menu"

const paths = (permissions: PermissionCode[]) => getVisibleAdminMenuItems(permissions).map(({ path }) => path)

describe("admin permission navigation", () => {
  it("shows different menu scopes for the four administrator profiles", () => {
    expect(paths(["dashboard:read", "organization:read", "contact:read", "group:read", "message:read", "file:read", "workbench:read", "system:read", "audit:read"])).toHaveLength(9)
    expect(paths(["dashboard:read", "organization:read", "contact:read", "group:read", "workbench:read"])).toEqual(["/admin", "/admin/organization", "/admin/contacts", "/admin/groups", "/admin/workbench"])
    expect(paths(["dashboard:read", "message:read", "file:read", "audit:read"])).toEqual(["/admin", "/admin/messages", "/admin/files", "/admin/audit"])
    expect(paths(["dashboard:read", "organization:read", "contact:read", "group:read", "file:read", "workbench:read", "system:read"])).not.toContain("/admin/messages")
  })
})
