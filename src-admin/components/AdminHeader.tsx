import { LogOut, Menu, Monitor, Moon, Sun, Undo2 } from "lucide-react"
import { useLocation, useNavigate } from "react-router-dom"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useAuthStore } from "@/stores/useAuthStore"
import { adminMenuItems } from "../admin-menu"

export function AdminHeader({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { theme, setTheme } = useTheme()
  const { user, roles, logout } = useAuthStore()
  const title = adminMenuItems.find(({ path }) => path === location.pathname)?.label ?? "管理后台"
  const cycleTheme = () => setTheme(theme === "light" ? "dark" : theme === "dark" ? "system" : "light")
  const ThemeIcon = theme === "light" ? Sun : theme === "dark" ? Moon : Monitor
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur md:px-6">
      <Button size="icon" variant="ghost" className="lg:hidden" onClick={onOpenSidebar}><Menu className="h-5 w-5" /></Button>
      <div><h1 className="font-semibold">{title}</h1><p className="hidden text-xs text-muted-foreground sm:block">{roles.join(" · ")}</p></div>
      <div className="ml-auto flex items-center gap-2">
        <Button size="icon" variant="ghost" title="切换主题" onClick={cycleTheme}><ThemeIcon className="h-4 w-4" /></Button>
        <Button variant="outline" className="hidden sm:inline-flex" onClick={() => navigate("/")}><Undo2 className="mr-2 h-4 w-4" />返回 Web 端</Button>
        <Avatar className="h-8 w-8"><AvatarImage src={user?.avatar} /><AvatarFallback>{user?.name?.[0] ?? "管"}</AvatarFallback></Avatar>
        <Button size="icon" variant="ghost" title="退出后台" onClick={() => void logout().then(() => navigate("/admin/login", { replace: true }))}><LogOut className="h-4 w-4" /></Button>
      </div>
    </header>
  )
}
