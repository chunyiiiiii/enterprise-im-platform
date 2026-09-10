import { Outlet, useMatch } from "react-router-dom"
import { MessageSquare } from "lucide-react"
import SessionList from "@/pages/chat/SessionList"

export default function ChatShell() {
  const roomOpen = Boolean(useMatch("/chat/:id"))
  return <div className="flex h-full min-w-0"><aside className={`${roomOpen ? "hidden md:flex" : "flex"} h-full w-full shrink-0 flex-col border-r md:w-[360px] lg:w-[400px]`}><SessionList /></aside><section className={`${roomOpen ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>{roomOpen ? <Outlet /> : <div className="flex h-full flex-col items-center justify-center text-muted-foreground"><MessageSquare className="mb-4 h-16 w-16 opacity-20" /><p>选择一个会话开始沟通</p></div>}</section></div>
}
