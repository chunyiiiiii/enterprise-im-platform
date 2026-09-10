import { RouterProvider } from "react-router-dom"
import { useEffect } from "react"
import { ThemeProvider, useTheme } from "@/components/theme-provider"
import { useAuthStore } from "@/stores/useAuthStore"
import { useChatStore } from "@/stores/useChatStore"
import { settingsApi } from "@/services/settings-api"
import { router } from "./router"

function RealtimeSession() {
  const userId = useAuthStore((state) => state.user?.id)
  const sessionStatus = useAuthStore((state) => state.sessionStatus)
  const syncConversations = useChatStore((state) => state.syncConversations)
  const connectRealtime = useChatStore((state) => state.connectRealtime)
  const resetChat = useChatStore((state) => state.reset)
  const { setTheme } = useTheme()

  useEffect(() => {
    if (sessionStatus === "anonymous") {
      resetChat()
      setTheme("light")
      delete document.documentElement.dataset.fontScale
      document.documentElement.lang = "zh-CN"
    }
  }, [sessionStatus, resetChat, setTheme])

  useEffect(() => {
    if (!userId || sessionStatus !== "authenticated") return
    let active = true
    void settingsApi.get().then((settings) => {
      if (!active) return
      setTheme(settings.general.theme)
      document.documentElement.dataset.fontScale = settings.general.fontScale
      document.documentElement.lang = settings.general.language
    }).catch(() => undefined)
    void syncConversations(userId)
    const disconnect = connectRealtime(userId)
    return () => { active = false; disconnect() }
  }, [userId, sessionStatus, syncConversations, connectRealtime, setTheme])

  return null
}

function App() {
  return (
    <ThemeProvider defaultTheme="light" storageKey="vite-ui-theme">
      <RealtimeSession />
      <RouterProvider router={router} />
    </ThemeProvider>
  )
}

export default App
