import { Activity, Building2, FolderOpen, LayoutDashboard, MessagesSquare, Settings, ShieldCheck, Users, Workflow } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import type { PermissionCode } from "@shared/contracts"

export interface AdminMenuItem { label: string; path: string; permission: PermissionCode; icon: LucideIcon }

export const adminMenuItems: AdminMenuItem[] = [
  { label: "数据概览", path: "/admin", permission: "dashboard:read", icon: LayoutDashboard },
  { label: "企业与组织", path: "/admin/organization", permission: "organization:read", icon: Building2 },
  { label: "好友关系", path: "/admin/contacts", permission: "contact:read", icon: Users },
  { label: "群聊管理", path: "/admin/groups", permission: "group:read", icon: MessagesSquare },
  { label: "消息审计", path: "/admin/messages", permission: "message:read", icon: ShieldCheck },
  { label: "文件资源", path: "/admin/files", permission: "file:read", icon: FolderOpen },
  { label: "工作台应用", path: "/admin/workbench", permission: "workbench:read", icon: Workflow },
  { label: "系统设置", path: "/admin/system", permission: "system:read", icon: Settings },
  { label: "审计日志", path: "/admin/audit", permission: "audit:read", icon: Activity },
]

export function getVisibleAdminMenuItems(permissions: PermissionCode[]) {
  return adminMenuItems.filter(({ permission }) => permissions.includes(permission))
}
