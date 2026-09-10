import { useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { useAuthStore } from "@/stores/useAuthStore"
import { AdminLayout } from "./AdminLayout"

export default function AdminApp() {
  const navigate = useNavigate()
  const logout = useAuthStore((state) => state.logout)

  useEffect(() => {
    const handleUnauthorized = () => {
      void logout().finally(() => navigate("/admin/login?expired=1", { replace: true }))
    }
    window.addEventListener("im:unauthorized", handleUnauthorized)
    return () => window.removeEventListener("im:unauthorized", handleUnauthorized)
  }, [logout, navigate])

  return <AdminLayout />
}
