import { useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { MessageSquare } from "lucide-react"
import { useAuthStore } from "@/stores/useAuthStore"

export default function Startup() {
  const navigate = useNavigate()
  const restoreSession = useAuthStore((state) => state.restoreSession)

  useEffect(() => {
    void restoreSession().then((authenticated) => {
      navigate(authenticated ? "/" : "/auth/login", { replace: true })
    })
  }, [navigate, restoreSession])

  return (
    <div className="flex h-screen w-full flex-col items-center justify-between bg-background pb-10 pt-[30vh]">
      <div className="flex animate-in flex-col items-center gap-4 fade-in zoom-in duration-500">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary text-primary-foreground shadow-xl">
          <MessageSquare className="h-10 w-10 fill-current" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">企业通信</h1>
        <p className="text-sm text-muted-foreground">正在安全恢复会话…</p>
      </div>
      <p className="text-xs text-muted-foreground opacity-50">Secure Enterprise Communication</p>
    </div>
  )
}
