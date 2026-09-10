import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Bot, ChevronRight, Search, ShieldCheck, Star, UserPlus, Users } from "lucide-react"
import type { ContactDTO } from "@shared/contracts"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { contactApi } from "@/services/contact-api"
import { OrganizationTree } from "./OrganizationTree"

function ContactRow({ contact }: { contact: ContactDTO }) {
  const navigate = useNavigate()
  const user = contact.contactUser
  return (
    <button className="flex w-full items-center gap-3 border-b px-4 py-3 text-left hover:bg-muted/50" onClick={() => navigate(`/contact/profile/${user.id}`)}>
      <div className="relative">
        <Avatar><AvatarImage src={user.avatarUrl ?? undefined} /><AvatarFallback>{(contact.alias || user.name)[0]}</AvatarFallback></Avatar>
        {user.presence !== "offline" && <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-background ${user.presence === "online" ? "bg-green-500" : "bg-orange-500"}`} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 truncate font-medium">{contact.alias || user.name}{user.isOfficial && <ShieldCheck className="h-3.5 w-3.5 text-blue-500" />}{user.isRobot && <Bot className="h-3.5 w-3.5 text-orange-500" />}{contact.isFavorite && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}</div>
        <p className="truncate text-xs text-muted-foreground">{contact.tags.join(" · ") || user.signature || user.jobTitle || "企业联系人"}</p>
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </button>
  )
}

export default function ContactList() {
  const navigate = useNavigate()
  const [keyword, setKeyword] = useState("")
  const [activeTab, setActiveTab] = useState("org")
  const [contacts, setContacts] = useState<ContactDTO[]>([])
  const [error, setError] = useState("")
  useEffect(() => {
    if (activeTab !== "contacts") return
    let active = true
    const timer = window.setTimeout(() => void contactApi.listContacts(keyword).then((result) => { if (active) { setContacts(result.items); setError("") } }).catch((loadError) => { if (active) setError(loadError instanceof Error ? loadError.message : "联系人加载失败") }), 150)
    return () => { active = false; window.clearTimeout(timer) }
  }, [activeTab, keyword])
  const sections = useMemo(() => ({
    special: contacts.filter((item) => item.isSpecialAttention),
    official: contacts.filter((item) => item.contactUser.isOfficial || item.contactUser.isRobot),
    normal: contacts.filter((item) => !item.isSpecialAttention && !item.contactUser.isOfficial && !item.contactUser.isRobot).sort((a, b) => (a.alias || a.contactUser.name).localeCompare(b.alias || b.contactUser.name, "zh-CN")),
  }), [contacts])
  const renderSection = (label: string, items: ContactDTO[]) => items.length > 0 && <><div className="bg-muted/50 px-4 py-1.5 text-xs text-muted-foreground">{label}</div>{items.map((item) => <ContactRow key={item.id} contact={item} />)}</>
  return (
    <div className="flex h-full flex-col bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="flex items-center gap-3 px-4 py-3"><div className="relative flex-1"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="border-none bg-muted/50 pl-9" placeholder={activeTab === "org" ? "搜索部门、成员、职位" : "搜索好友、备注、手机号"} value={keyword} onChange={(event) => setKeyword(event.target.value)} /></div><Button variant="ghost" size="icon" onClick={() => navigate("/contact/new")}><UserPlus className="h-5 w-5" /></Button></div>
        <Tabs value={activeTab} onValueChange={(value) => { setActiveTab(value); setKeyword("") }}><TabsList className="grid w-full grid-cols-2 rounded-none border-t bg-transparent p-0"><TabsTrigger value="org">组织架构</TabsTrigger><TabsTrigger value="contacts">联系人</TabsTrigger></TabsList></Tabs>
      </header>
      <ScrollArea className="flex-1">
        {activeTab === "org" ? <OrganizationTree keyword={keyword} /> : <div>
          {!keyword && <div className="border-b"><button className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/50" onClick={() => navigate("/contact/new")}><span className="flex h-10 w-10 items-center justify-center rounded bg-orange-500 text-white"><UserPlus className="h-6 w-6" /></span><span className="flex-1 font-medium">新的朋友</span><ChevronRight className="h-4 w-4" /></button><button className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/50" onClick={() => navigate("/contact/groups")}><span className="flex h-10 w-10 items-center justify-center rounded bg-green-500 text-white"><Users className="h-6 w-6" /></span><span className="flex-1 font-medium">群聊</span><ChevronRight className="h-4 w-4" /></button></div>}
          {error && <div className="p-4 text-sm text-destructive">{error}</div>}
          {renderSection("特别关注", sections.special)}{renderSection("官方与机器人", sections.official)}{renderSection("A–Z", sections.normal)}
          {!error && contacts.length === 0 && <div className="p-10 text-center text-sm text-muted-foreground">暂无匹配联系人</div>}
        </div>}
      </ScrollArea>
    </div>
  )
}
