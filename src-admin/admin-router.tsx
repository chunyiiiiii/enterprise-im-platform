import type { ReactNode } from "react"
import type { RouteObject } from "react-router-dom"
import type { PermissionCode } from "@shared/contracts"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"
import AdminApp from "./AdminApp"
import { AdminRoleGate, RequireAdminPermission } from "./components/AdminRouteGuards"
import DashboardPage from "./pages/DashboardPage"
import AdminLoginPage from "./pages/LoginPage"
import ForbiddenPage from "./pages/ForbiddenPage"
import OrganizationPage from "./pages/organization/OrganizationPage"
import FriendRelationsPage from "./pages/contacts/FriendRelationsPage"
import GroupsPage from "./pages/groups/GroupsPage"
import MessageAuditPage from "./pages/audit/MessageAuditPage"
import AuditLogsPage from "./pages/audit/AuditLogsPage"
import ResourcesPage from "./pages/resources/ResourcesPage"
import WorkbenchAppsPage from "./pages/workbench/WorkbenchAppsPage"
import SystemSettingsPage from "./pages/system/SystemSettingsPage"

const permissionPage = (permission: PermissionCode, element: ReactNode) => <RequireAdminPermission permission={permission}>{element}</RequireAdminPermission>

export const adminRoutes: RouteObject[] = [
  { path: "/admin/login", element: <AdminLoginPage /> },
  { path: "/admin/forbidden", element: <ForbiddenPage /> },
  {
    path: "/admin",
    element: <ProtectedRoute><AdminRoleGate><AdminApp /></AdminRoleGate></ProtectedRoute>,
    children: [
      { index: true, element: permissionPage("dashboard:read", <DashboardPage />) },
      { path: "organization", element: permissionPage("organization:read", <OrganizationPage />) },
      { path: "contacts", element: permissionPage("contact:read", <FriendRelationsPage />) },
      { path: "groups", element: permissionPage("group:read", <GroupsPage />) },
      { path: "messages", element: permissionPage("message:read", <MessageAuditPage />) },
      { path: "files", element: permissionPage("file:read", <ResourcesPage />) },
      { path: "workbench", element: permissionPage("workbench:read", <WorkbenchAppsPage />) },
      { path: "system", element: permissionPage("system:read", <SystemSettingsPage />) },
      { path: "audit", element: permissionPage("audit:read", <AuditLogsPage />) },
    ],
  },
]
