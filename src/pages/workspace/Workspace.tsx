import { useEffect, useState } from "react"
import { AppWindow, LayoutGrid } from "lucide-react"
import type { WorkbenchAppDTO } from "@shared/contracts"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { workbenchApi } from "@/services/workbench-api"

const knownInternalRoutes = new Set(["/chat", "/contact", "/contact/new", "/contact/groups", "/workspace", "/me", "/settings", "/settings/notification", "/files", "/search", "/me/favorites"])

function safeOpen(app: WorkbenchAppDTO) {
  if (app.url.startsWith("/")) {
    const pathname = app.url.split("?")[0]!.replace(/\/+$/, "") || "/"
    if (knownInternalRoutes.has(pathname)) { window.location.assign(app.url); return }
    window.alert("该应用暂未提供对应页面，请联系管理员确认应用是否已发布")
    return
  }
  try { const url = new URL(app.url); if (!["http:", "https:"].includes(url.protocol)) throw new Error(); window.open(url.toString(), "_blank", "noopener,noreferrer") } catch { window.alert("该应用地址不安全，已阻止打开") }
}

export default function Workspace() {
  const [apps, setApps] = useState<WorkbenchAppDTO[]>([]); const [error, setError] = useState(""); const [loading, setLoading] = useState(true)
  useEffect(() => { void workbenchApi.list().then(setApps).catch((reason) => setError(reason instanceof Error ? reason.message : "工作台加载失败")).finally(() => setLoading(false)) }, [])
  return <div className="h-full overflow-y-auto bg-muted/20"><header className="sticky top-0 z-10 border-b bg-background/95 px-5 py-4 backdrop-blur"><h1 className="text-lg font-semibold">工作台</h1><p className="text-xs text-muted-foreground">企业配置的应用会按权限自动显示</p></header><main className="mx-auto max-w-5xl p-4"><div className="mb-6 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white shadow"><h2 className="text-xl font-bold">欢迎开始新的一天</h2><p className="mt-1 text-sm text-blue-100">安全访问企业服务与协作应用</p></div>{loading && <div className="p-12 text-center text-muted-foreground">正在加载应用…</div>}{error && <div className="rounded bg-destructive/10 p-3 text-destructive">{error}</div>}{!loading && !error && apps.length === 0 && <div className="p-12 text-center text-muted-foreground"><LayoutGrid className="mx-auto mb-3 h-10 w-10 opacity-30" />暂无对你开放的应用</div>}<div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">{apps.map((app) => <button key={app.id} className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-xl border bg-background p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" onClick={() => safeOpen(app)}><Avatar className="h-12 w-12 rounded-xl"><AvatarImage src={app.iconUrl ?? undefined} /><AvatarFallback className="rounded-xl bg-primary/10 text-primary"><AppWindow /></AvatarFallback></Avatar><span className="w-full truncate text-sm font-medium">{app.name}</span></button>)}</div></main></div>
}
