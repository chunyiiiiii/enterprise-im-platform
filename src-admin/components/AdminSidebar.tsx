import { NavLink } from "react-router-dom"
import { FileText, X } from "lucide-react"
import { useAuthStore } from "@/stores/useAuthStore"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { getVisibleAdminMenuItems } from "../admin-menu"

export function AdminSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const permissions = useAuthStore((state) => state.permissions)
  const visibleItems = getVisibleAdminMenuItems(permissions)
  return (
    <>
      {open && <button aria-label="关闭后台导航" className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={onClose} />}
      <aside className={cn("fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-background transition-transform lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex h-16 items-center gap-3 border-b px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"><FileText className="h-5 w-5" /></div>
          <div><div className="font-semibold">企业通信管理后台</div><div className="text-xs text-muted-foreground">Enterprise Console</div></div>
          <Button size="icon" variant="ghost" className="ml-auto lg:hidden" onClick={onClose}><X className="h-4 w-4" /></Button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {visibleItems.map(({ label, path, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === "/admin"} onClick={onClose} className={({ isActive }) => cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-muted", isActive && "bg-primary text-primary-foreground hover:bg-primary")}>
              <Icon className="h-4 w-4" /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="border-t p-4 text-xs text-muted-foreground">菜单已按当前管理员权限过滤</div>
      </aside>
    </>
  )
}
