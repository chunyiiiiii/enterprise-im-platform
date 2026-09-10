import { useState } from "react"
import { Outlet } from "react-router-dom"
import { AdminHeader } from "./components/AdminHeader"
import { AdminSidebar } from "./components/AdminSidebar"
import "./styles/admin.css"

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  return (
    <div className="admin-shell min-h-screen bg-muted/30 text-foreground">
      <AdminSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="admin-main-column min-h-screen">
        <AdminHeader onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="mx-auto w-full max-w-[1600px] p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
