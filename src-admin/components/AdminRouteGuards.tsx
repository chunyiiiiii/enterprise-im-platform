import type { ReactNode } from "react"
import { Navigate } from "react-router-dom"
import type { PermissionCode } from "@shared/contracts"
import { useAuthStore } from "@/stores/useAuthStore"

export function AdminRoleGate({ children }: { children: ReactNode }) {
  const roles = useAuthStore((state) => state.roles)
  return roles.length > 0 ? children : <Navigate to="/admin/forbidden" replace />
}

export function RequireAdminPermission({ permission, children }: { permission: PermissionCode; children: ReactNode }) {
  const allowed = useAuthStore((state) => state.hasPermission(permission))
  return allowed ? children : <Navigate to="/admin/forbidden" replace />
}
