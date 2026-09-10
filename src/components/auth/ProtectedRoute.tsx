import { useEffect, type ReactNode } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { MessageSquare } from "lucide-react"
import { useAuthStore } from "@/stores/useAuthStore"

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const location = useLocation()
  const { isAuthenticated, sessionStatus, restoreSession, needsOnboarding, dismissOnboarding } = useAuthStore()

  useEffect(() => {
    if (sessionStatus === "idle") {
      void restoreSession()
    }
  }, [restoreSession, sessionStatus])

  if (sessionStatus === "idle" || sessionStatus === "restoring") {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <MessageSquare className="h-6 w-6 animate-pulse text-primary" />
          正在恢复登录状态…
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" replace state={{ from: location.pathname }} />
  }

  return (
    <>
      {children}
      {needsOnboarding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-background p-6 text-center shadow-2xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-semibold">欢迎使用企业通信</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              登录状态已安全保存。你可以从消息、通讯录和工作台开始体验完整功能。
            </p>
            <button className="mt-5 w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" onClick={dismissOnboarding}>
              开始使用
            </button>
          </div>
        </div>
      )}
    </>
  )
}
