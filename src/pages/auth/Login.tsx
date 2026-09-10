import { useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { KeyRound, MessageSquare, ShieldCheck, Smartphone } from "lucide-react"
import type { AuthCapabilitiesDTO } from "@shared/contracts"
import { useAuthStore } from "@/stores/useAuthStore"
import { authApi } from "@/services/auth-api"
import { HttpError } from "@/services/http"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

type LoginMethod = "phone" | "password"

function errorMessage(error: unknown) {
  return error instanceof HttpError || error instanceof Error ? error.message : "登录失败，请稍后重试"
}

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const completeLogin = useAuthStore((state) => state.completeLogin)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const [isLoading, setIsLoading] = useState(false)
  const [isRequestingCode, setIsRequestingCode] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [loginMethod, setLoginMethod] = useState<LoginMethod>("password")
  const [countdown, setCountdown] = useState(0)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [capabilities, setCapabilities] = useState<AuthCapabilitiesDTO | null>(null)
  const [formData, setFormData] = useState({
    phone: "13800001001",
    code: "",
    account: "user@im.local",
    password: "User123!",
  })

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/", { replace: true })
      return
    }
    void authApi.getCapabilities().then(setCapabilities).catch(() => undefined)
  }, [isAuthenticated, navigate])

  useEffect(() => {
    if (countdown <= 0) return
    const timer = window.setInterval(() => setCountdown((value) => Math.max(0, value - 1)), 1_000)
    return () => window.clearInterval(timer)
  }, [countdown])

  const ensureAgreement = () => {
    if (agreed) return true
    setError("请先阅读并同意用户协议和隐私政策")
    return false
  }

  const requestCode = async () => {
    setError("")
    setNotice("")
    if (!ensureAgreement()) return
    setIsRequestingCode(true)
    try {
      const result = await authApi.requestVerificationCode({ phone: formData.phone, purpose: "login" })
      setCountdown(result.retryAfter)
      setNotice(
        result.debugCode
          ? `本地开发验证码：${result.debugCode}（${result.expiresIn} 秒内有效）`
          : "验证码已发送，请注意查收",
      )
      if (result.debugCode) {
        setFormData((value) => ({ ...value, code: result.debugCode ?? value.code }))
      }
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setIsRequestingCode(false)
    }
  }

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault()
    setError("")
    if (!ensureAgreement()) return
    setIsLoading(true)
    try {
      const result = loginMethod === "password"
        ? await authApi.loginWithPassword({ account: formData.account, password: formData.password })
        : await authApi.loginWithSms({ phone: formData.phone, verificationCode: formData.code })
      completeLogin(result)
      const from = (location.state as { from?: string } | null)?.from
      navigate(from || "/", { replace: true })
    } catch (loginError) {
      setError(errorMessage(loginError))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <div className="flex flex-1 flex-col items-center justify-center gap-8 px-8 py-10">
        <div className="flex flex-col items-center gap-2">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
            <MessageSquare className="h-8 w-8 fill-current" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">企业通信</h1>
          <p className="text-sm text-muted-foreground">安全 · 高效 · 智能</p>
        </div>

        <div className="w-full max-w-sm space-y-4">
          <Tabs value={loginMethod} onValueChange={(value) => setLoginMethod(value as LoginMethod)}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="password">密码登录</TabsTrigger>
              <TabsTrigger value="phone">验证码登录</TabsTrigger>
            </TabsList>

            <form onSubmit={handleLogin} className="mt-4 space-y-4">
              <TabsContent value="password" className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="account">账号</Label>
                  <Input id="account" autoComplete="username" value={formData.account} onChange={(event) => setFormData({ ...formData, account: event.target.value })} placeholder="用户名 / 手机号 / 邮箱" required={loginMethod === "password"} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">密码</Label>
                  <Input id="password" type="password" autoComplete="current-password" value={formData.password} onChange={(event) => setFormData({ ...formData, password: event.target.value })} required={loginMethod === "password"} />
                </div>
              </TabsContent>

              <TabsContent value="phone" className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="phone">手机号</Label>
                  <Input id="phone" inputMode="tel" value={formData.phone} onChange={(event) => setFormData({ ...formData, phone: event.target.value })} required={loginMethod === "phone"} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="code">验证码</Label>
                  <div className="flex gap-2">
                    <Input id="code" inputMode="numeric" maxLength={6} value={formData.code} onChange={(event) => setFormData({ ...formData, code: event.target.value })} required={loginMethod === "phone"} />
                    <Button variant="outline" type="button" className="w-32" disabled={countdown > 0 || isRequestingCode} onClick={() => void requestCode()}>
                      {countdown > 0 ? `${countdown} 秒` : isRequestingCode ? "发送中…" : "获取验证码"}
                    </Button>
                  </div>
                </div>
              </TabsContent>

              {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
              {notice && <p className="rounded-md bg-primary/10 px-3 py-2 text-sm text-primary">{notice}</p>}

              <div className="flex items-start space-x-2">
                <Checkbox id="terms" checked={agreed} onCheckedChange={(checked) => setAgreed(checked === true)} />
                <label htmlFor="terms" className="text-xs leading-5 text-muted-foreground">
                  已阅读并同意 <span className="cursor-pointer text-primary">《用户协议》</span> 和 <span className="cursor-pointer text-primary">《隐私政策》</span>
                </label>
              </div>

              <Button className="w-full" type="submit" disabled={isLoading}>
                {isLoading ? "正在验证…" : "登录"}
              </Button>
            </form>
          </Tabs>

          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
            <div className="relative flex justify-center text-xs"><span className="bg-background px-2 text-muted-foreground">企业增强登录</span></div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" disabled={!capabilities?.sso.enabled} title={capabilities?.sso.message}>
              <Smartphone className="mr-2 h-4 w-4" />企业 SSO
            </Button>
            <Button variant="outline" disabled={!capabilities?.webAuthn.enabled} title={capabilities?.webAuthn.message}>
              <ShieldCheck className="mr-2 h-4 w-4" />WebAuthn
            </Button>
          </div>
          {capabilities && (
            <p className="text-center text-xs text-muted-foreground">
              <KeyRound className="mr-1 inline h-3 w-3" />
              {capabilities.sso.message}；{capabilities.webAuthn.message}
            </p>
          )}
        </div>
      </div>
      <div className="pb-6 text-center text-xs text-muted-foreground opacity-50">© 2026 IM 团队。保留所有权利。</div>
    </div>
  )
}
