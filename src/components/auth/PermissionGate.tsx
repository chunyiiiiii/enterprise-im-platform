import type { ReactNode } from "react"
import type { PermissionCode } from "@shared/contracts"
import { useAuthStore } from "@/stores/useAuthStore"

export function PermissionGate({
  permission,
  children,
  fallback = null,
}: {
  permission: PermissionCode
  children: ReactNode
  fallback?: ReactNode
}) {
  const allowed = useAuthStore((state) => state.hasPermission(permission))
  return allowed ? children : fallback
}
