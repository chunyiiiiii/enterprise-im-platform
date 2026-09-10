import { useEffect, useState } from "react"
import { Navigate, useLocation, useNavigate } from "react-router-dom"
import { LockKeyhole, ShieldCheck } from "lucide-react"
import { authApi } from "@/services/auth-api"
import { HttpError } from "@/services/http"
import { useAuthStore } from "@/stores/useAuthStore"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const demoAccounts = ["superadmin@im.local", "operation@im.local", "security@im.local", "readonly@im.local"]

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { completeLogin, isAuthenticated, roles, logout } = useAuthStore()
  const [account, setAccount] = useState(demoAccounts[0])
  const [password, setPassword] = useState("Admin123!")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const expired = new URLSearchParams(location.search).get("expired") === "1"

  useEffect(() => { if (isAuthenticated && roles.length > 0) navigate("/admin", { replace: true }) }, [isAuthenticated, navigate, roles.length])
  if (isAuthenticated && roles.length === 0) return <Navigate to="/admin/forbidden" replace />

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setLoading(true); setError("")
    try {
      const session = await authApi.loginWithPassword({ account, password })
      if (session.roles.length === 0) {
        await logout(); setError("该账号不是管理员，不能进入管理后台"); return
      }
      completeLogin(session); navigate("/admin", { replace: true })
    } catch (loginError) { setError(loginError instanceof HttpError || loginError instanceof Error ? loginError.message : "登录失败") }
    finally { setLoading(false) }
  }

  return <div className="grid min-h-screen bg-muted/30 lg:grid-cols-2"><div className="hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between"><div className="flex items-center gap-3 text-lg font-semibold"><ShieldCheck className="h-7 w-7" />企业通信管理后台</div><div><h1 className="max-w-xl text-4xl font-semibold leading-tight">统一管理组织、内容、安全与企业配置</h1><p className="mt-4 text-slate-400">权限隔离、操作审计、四类管理员职责分离。</p></div><p className="text-xs text-slate-500">Enterprise IM Administration</p></div><div className="flex items-center justify-center p-6"><form className="w-full max-w-md space-y-5 rounded-2xl border bg-background p-7 shadow-xl" onSubmit={(event) => void submit(event)}><div><div className="mb-4 inline-flex rounded-xl bg-primary/10 p-3 text-primary"><LockKeyhole className="h-6 w-6" /></div><h2 className="text-2xl font-semibold">管理员登录</h2><p className="mt-1 text-sm text-muted-foreground">请使用已分配后台角色的企业账号</p></div>{expired && <p className="rounded-md bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">登录已过期，请重新登录。</p>}{error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}<div className="space-y-2"><Label htmlFor="admin-account">管理员账号</Label><Input id="admin-account" value={account} onChange={(event) => setAccount(event.target.value)} autoComplete="username" /></div><div className="space-y-2"><Label htmlFor="admin-password">密码</Label><Input id="admin-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" /></div><Button className="w-full" disabled={loading}>{loading ? "登录中…" : "进入管理后台"}</Button><div><p className="mb-2 text-xs text-muted-foreground">演示管理员（密码均为 Admin123!）</p><div className="flex flex-wrap gap-2">{demoAccounts.map((demo) => <button key={demo} type="button" className="rounded border px-2 py-1 text-xs hover:bg-muted" onClick={() => setAccount(demo)}>{demo.split("@")[0]}</button>)}</div></div><Button type="button" variant="ghost" className="w-full" onClick={() => navigate("/")}>返回 Web 端</Button></form></div></div>
}
