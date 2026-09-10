import { useEffect, useMemo, useState, type ReactNode } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { Building2, ChevronLeft, FileText, MessageSquare, Mic, Search, Users, X } from "lucide-react"
import type { SearchResultDTO } from "@shared/contracts"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { fileApi } from "@/services/file-api"
import { searchApi } from "@/services/search-api"

const HISTORY_KEY = "im.searchHistory"
const empty: SearchResultDTO = { users: [], departments: [], conversations: [], messages: [], files: [] }
type BrowserSpeechRecognition = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; onstart: (() => void) | null; onend: (() => void) | null; onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null; onerror: (() => void) | null }

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (!count) return null
  return <section><div className="sticky top-0 z-10 bg-muted/90 px-4 py-2 text-xs font-semibold backdrop-blur">{title}（{count}）</div>{children}</section>
}

function ResultButton({ icon, title, subtitle, onClick }: { icon: ReactNode; title: string; subtitle?: string | null; onClick: () => void }) {
  return <button className="flex w-full items-center gap-3 border-b p-3 text-left hover:bg-muted/50" onClick={onClick}>{icon}<span className="min-w-0"><b className="block truncate">{title}</b>{subtitle && <small className="block truncate text-muted-foreground">{subtitle}</small>}</span></button>
}

export default function GlobalSearch() {
  const navigate = useNavigate(); const [params] = useSearchParams(); const conversationId = params.get("sessionId") ?? undefined
  const [query, setQuery] = useState(""); const [result, setResult] = useState<SearchResultDTO>(empty); const [loading, setLoading] = useState(false); const [error, setError] = useState("")
  const [listening, setListening] = useState(false)
  const [history, setHistory] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]") as string[] } catch { return [] } })

  const commitHistory = (keyword: string) => {
    const normalized = keyword.trim()
    if (!normalized) return
    setHistory((current) => { const next = [normalized, ...current.filter((item) => item !== normalized)].slice(0, 8); localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); return next })
  }

  useEffect(() => {
    const normalized = query.trim()
    if (!normalized) return
    let active = true
    const timer = window.setTimeout(() => {
      setLoading(true)
      void searchApi.search(normalized, conversationId).then((data) => {
        if (!active) return
        setResult(data); setError("")
      }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "搜索失败") }).finally(() => { if (active) setLoading(false) })
    }, 250)
    return () => { active = false; window.clearTimeout(timer) }
  }, [conversationId, query])

  const visible = query.trim() ? result : empty
  const total = useMemo(() => Object.values(visible).reduce((sum, items) => sum + items.length, 0), [visible])
  const updateQuery = (next: string) => { setQuery(next); if (!next.trim()) { setResult(empty); setError(""); setLoading(false) } }
  const commitSearch = () => { commitHistory(query) }
  const startVoice = () => {
    const speechWindow = window as typeof window & { SpeechRecognition?: new () => BrowserSpeechRecognition; webkitSpeechRecognition?: new () => BrowserSpeechRecognition }
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!Recognition) { setError("当前浏览器不支持语音搜索，请使用文字搜索"); return }
    const recognition = new Recognition(); recognition.lang = "zh-CN"; recognition.continuous = false; recognition.interimResults = false
    recognition.onstart = () => { setListening(true); setError("") }
    recognition.onresult = (event) => { const transcript = event.results[0]?.[0].transcript ?? ""; updateQuery(transcript); commitHistory(transcript) }
    recognition.onerror = () => { setListening(false); setError("未能识别语音，请检查麦克风权限后重试") }
    recognition.onend = () => setListening(false)
    try { setError(""); setListening(true); recognition.start(); window.setTimeout(() => { try { recognition.stop() } catch { /* 已自动结束 */ } }, 10000) } catch { setListening(false); setError("语音搜索启动失败，请检查麦克风权限") }
  }
  const openMessage = (id: string, messageId?: string) => navigate(`/chat/${id}${messageId ? `?message=${messageId}` : ""}`)

  return <div className="flex h-full flex-col bg-background">
    <header className="flex items-center gap-2 border-b p-3">
      <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ChevronLeft /></Button>
      <div className="relative flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input autoFocus className="pl-9 pr-9" placeholder={conversationId ? "搜索本会话聊天记录" : "搜索联系人、部门、群聊、消息和文件"} value={query} onChange={(event) => updateQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") commitSearch() }} />{query && <button aria-label="清空搜索" className="absolute right-3 top-2.5" onClick={() => updateQuery("")}><X className="h-4 w-4" /></button>}</div>
      <Button variant={listening ? "default" : "ghost"} size="icon" title="语音搜索" onClick={startVoice}><Mic className={listening ? "animate-pulse" : ""} /></Button>
    </header>
    {listening && <div className="bg-primary/10 px-4 py-2 text-center text-sm text-primary">正在聆听，请说出要搜索的内容…</div>}
    {query && error && <div className="bg-destructive/10 px-4 py-2 text-sm text-destructive">{error}</div>}
    <main className="min-h-0 flex-1 overflow-y-auto">
      {!query && <div className="p-4"><div className="mb-3 flex justify-between text-sm font-medium"><span>搜索历史</span>{history.length > 0 && <button className="text-xs text-muted-foreground" onClick={() => { setHistory([]); localStorage.removeItem(HISTORY_KEY) }}>清除</button>}</div><div className="flex flex-wrap gap-2">{history.map((item) => <button key={item} className="rounded-full bg-muted px-3 py-1 text-sm" onClick={() => { updateQuery(item); commitHistory(item) }}>{item}</button>)}</div></div>}
      {loading && <div className="p-8 text-center text-sm text-muted-foreground">正在搜索…</div>}
      {!loading && query && total === 0 && !error && <div className="p-12 text-center text-muted-foreground"><Search className="mx-auto mb-3 h-10 w-10 opacity-30" />未找到相关内容</div>}
      <Section title="联系人" count={visible.users.length}>{visible.users.map((user) => <ResultButton key={user.id} icon={<Avatar><AvatarImage src={user.avatarUrl ?? undefined} /><AvatarFallback>{user.name[0]}</AvatarFallback></Avatar>} title={user.name} subtitle={user.jobTitle ?? user.email ?? "企业成员"} onClick={() => navigate(`/contact/profile/${user.id}`)} />)}</Section>
      <Section title="部门" count={visible.departments.length}>{visible.departments.map((department) => <ResultButton key={department.id} icon={<Building2 className="text-blue-500" />} title={department.name} onClick={() => navigate(`/contact/organization/${department.id}`)} />)}</Section>
      <Section title="群聊与会话" count={visible.conversations.length}>{visible.conversations.map((conversation) => <ResultButton key={conversation.id} icon={<Users />} title={conversation.title} onClick={() => openMessage(conversation.id)} />)}</Section>
      <Section title="聊天记录" count={visible.messages.length}>{visible.messages.map((message) => <ResultButton key={message.id} icon={<MessageSquare />} title={visible.conversations.find((item) => item.id === message.conversationId)?.title ?? "聊天记录"} subtitle={message.content} onClick={() => openMessage(message.conversationId, message.id)} />)}</Section>
      <Section title="文件" count={visible.files.length}>{visible.files.map((file) => <ResultButton key={file.id} icon={<FileText className="text-blue-500" />} title={file.name} subtitle={`${Math.ceil(file.size / 1024)} KB`} onClick={() => void fileApi.download(file.id, file.name)} />)}</Section>
    </main>
  </div>
}
