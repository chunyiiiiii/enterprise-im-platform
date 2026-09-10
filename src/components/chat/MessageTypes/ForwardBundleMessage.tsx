import { useEffect, useMemo, useRef, useState } from "react"
import { MessagesSquare } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { organizationApi } from "@/services/organization-api"
import { useAuthStore } from "@/stores/useAuthStore"
import { useChatStore } from "@/stores/useChatStore"

interface BundleRecord { id?: string; senderId?: string; senderName?: string; type?: string; content?: string; createdAt?: string }

export function ForwardBundleMessage({ content }: { content: string }) {
  const [open, setOpen] = useState(false)
  const [resolvedNames, setResolvedNames] = useState<Record<string, string>>({})
  const attemptedNameIds = useRef(new Set<string>())
  const currentUser = useAuthStore((state) => state.user)
  const users = useChatStore((state) => state.users)
  const bundle = useMemo(() => {
    try { const parsed = JSON.parse(content) as { title?: string; messages?: BundleRecord[] }; return { title: parsed.title || "合并转发的聊天记录", messages: parsed.messages ?? [] } }
    catch { return { title: "合并转发的聊天记录", messages: [{ content }] } }
  }, [content])
  const { title, messages } = bundle
  useEffect(() => {
    if (!open) return
    const missingIds = [...new Set(messages.map((message) => message.senderId).filter((id): id is string => Boolean(id && !attemptedNameIds.current.has(id) && !resolvedNames[id] && !users[id] && id !== currentUser?.id)))]
    if (!missingIds.length) return
    missingIds.forEach((id) => attemptedNameIds.current.add(id))
    let active = true
    void Promise.allSettled(missingIds.map((id) => organizationApi.getUser(id))).then((results) => {
      if (!active) return
      const names: Record<string, string> = {}
      results.forEach((result, index) => { if (result.status === "fulfilled") names[missingIds[index]] = result.value.user.name })
      setResolvedNames((current) => ({ ...current, ...names }))
    })
    return () => { active = false }
  }, [currentUser?.id, messages, open, resolvedNames, users])
  const nameOf = (message: BundleRecord) => message.senderName || (currentUser && message.senderId === currentUser.id ? currentUser.name : undefined) || (message.senderId ? users[message.senderId]?.name || resolvedNames[message.senderId] : undefined) || "成员"
  const isMine = (message: BundleRecord) => Boolean(message.senderId && message.senderId === currentUser?.id)
  return <><button type="button" className="w-64 text-left" onClick={() => setOpen(true)}><div className="flex items-center gap-2 font-medium"><MessagesSquare className="h-4 w-4" />{title}</div><div className="mt-2 space-y-1 border-t pt-2 text-xs opacity-80">{messages.slice(0, 3).map((message, index) => <div key={message.id ?? index} className="truncate"><span className="font-medium">{nameOf(message)}：</span>{message.content || `[${message.type || "消息"}]`}</div>)}<div className="pt-1 text-muted-foreground">共 {messages.length} 条，点击查看详情</div></div></button><Dialog open={open} onOpenChange={setOpen}><DialogContent className="flex max-h-[80vh] max-w-lg flex-col"><DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader><div className="min-h-0 space-y-4 overflow-y-auto border-t bg-muted/20 p-4">{messages.map((message, index) => <article key={message.id ?? index} className={cn("flex flex-col", isMine(message) ? "items-end" : "items-start")}><div className="mb-1 text-xs text-muted-foreground">{nameOf(message)}{message.createdAt ? ` · ${new Date(message.createdAt).toLocaleString("zh-CN")}` : ""}</div><div className={cn("max-w-[78%] rounded-xl px-3 py-2 text-sm whitespace-pre-wrap break-words", isMine(message) ? "bg-primary text-primary-foreground" : "border bg-background")}>{message.content || `[${message.type || "消息"}]`}</div></article>)}</div></DialogContent></Dialog></>
}
