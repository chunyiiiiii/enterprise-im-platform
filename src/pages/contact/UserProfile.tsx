import { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { Ban, Briefcase, ChevronLeft, Globe, Laptop, MessageSquare, Phone, Share2, Star, UserMinus, UserPlus, Users } from "lucide-react"
import type { ContactRelationDTO, OrganizationUserDTO } from "@shared/contracts"
import type { Group, User } from "@/types"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ContactSelector } from "@/components/common/ContactSelector"
import { contactApi } from "@/services/contact-api"
import { organizationApi } from "@/services/organization-api"
import { useAuthStore } from "@/stores/useAuthStore"
import { useChatStore } from "@/stores/useChatStore"

export default function UserProfile() {
  const { id = "" } = useParams()
  const navigate = useNavigate()
  const { createSession, sessions, sendServerMessage } = useChatStore()
  const currentUserId = useAuthStore((state) => state.user?.id)
  const [profile, setProfile] = useState<OrganizationUserDTO | null>(null)
  const [relation, setRelation] = useState<ContactRelationDTO | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    void Promise.all([organizationApi.getUser(id), contactApi.getRelation(id)]).then(([userResult, relationResult]) => {
      if (active) { setProfile(userResult); setRelation(relationResult) }
    }).catch((loadError) => { if (active) setError(loadError instanceof Error ? loadError.message : "成员资料加载失败") })
    return () => { active = false }
  }, [id])

  if (error) return <div className="flex h-full items-center justify-center text-sm text-destructive">{error}</div>
  if (!profile) return <div className="flex h-full items-center justify-center text-sm text-muted-foreground">正在加载成员资料…</div>

  const { user, memberships } = profile
  const primary = memberships.find(({ isPrimary }) => isPrimary)
  const refreshRelation = () => void contactApi.getRelation(id).then(setRelation)
  const sendMessage = async () => {
    const existing = sessions.find((session) => session.targetId === user.id && session.type === "single")
    if (existing) navigate(`/chat/${existing.id}`)
    else { const conversationId = await createSession(user.id, "single"); if (conversationId) navigate(`/chat/${conversationId}`) }
  }
  const updateAlias = async () => {
    const alias = window.prompt("设置好友备注", relation?.alias ?? "")
    if (alias !== null) { await contactApi.updateContact(id, { alias: alias.trim() || null }); refreshRelation() }
  }
  const share = async (selected: (User | Group)[]) => {
    const target = selected[0]
    if (!target) return
    let conversationId: string | null | undefined
    if ("status" in target) {
      conversationId = sessions.find((session) => session.type === "single" && session.targetId === target.id)?.id
      if (!conversationId) conversationId = await createSession(target.id, "single")
    } else {
      conversationId = sessions.find((session) => session.type === "group" && (session.id === target.id || session.targetId === target.id))?.id
    }
    if (!conversationId) { window.alert("目标会话不存在或不可用"); return }
    await sendServerMessage({ clientMessageId: crypto.randomUUID(), conversationId, type: "card", content: user.name, cardUserId: user.id })
    setShareOpen(false)
    window.alert(`已将 ${user.name} 的联系人名片分享至 ${target.name}`)
  }

  return <>
    <div className="flex h-full flex-col bg-background">
      <header className="sticky top-0 z-10 flex items-center bg-background/95 px-4 py-3 backdrop-blur"><Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ChevronLeft className="h-6 w-6" /></Button></header>
      <div className="flex-1 overflow-y-auto px-6 pb-8 pt-4">
        <div className="mb-6 flex items-start gap-4"><Avatar className="h-20 w-20 rounded-lg border"><AvatarImage src={user.avatarUrl ?? undefined} /><AvatarFallback>{user.name[0]}</AvatarFallback></Avatar><div className="flex-1 pt-1"><h1 className="text-xl font-bold">{relation?.alias || user.name}</h1>{relation?.alias && <p className="text-sm text-muted-foreground">原名：{user.name}</p>}<p className="mt-1 text-sm text-muted-foreground">{user.employeeNumber ? `员工编号 ${user.employeeNumber}` : `ID ${user.id.slice(0, 8)}`} · {user.presence === "online" ? "在线" : "离线"}</p></div></div>
        <Separator className="my-4" />
        <div className="space-y-5 text-sm"><div className="flex gap-3"><Briefcase className="h-5 w-5 text-muted-foreground" /><div><div className="text-muted-foreground">职位</div><div>{primary?.jobTitle || user.jobTitle || "未设置"}</div></div></div><div className="flex gap-3"><Users className="h-5 w-5 text-muted-foreground" /><div><div className="text-muted-foreground">所属部门</div><div>{memberships.map(({ departmentName, isPrimary }) => `${departmentName}${isPrimary ? "（主部门）" : ""}`).join("、") || "未分配"}</div></div></div><div className="flex gap-3"><Globe className="h-5 w-5 text-muted-foreground" /><div><div className="text-muted-foreground">地区与短号</div><div>{[user.region, user.shortNumber && `短号 ${user.shortNumber}`].filter(Boolean).join(" · ") || "未设置"}</div></div></div><div className="flex gap-3"><Laptop className="h-5 w-5 text-muted-foreground" /><div><div className="text-muted-foreground">设备策略</div><div>当前 {user.deviceCount} 台，最多 {user.maxDevices} 台</div></div></div><div><div className="text-muted-foreground">个性签名</div><p>{user.signature || "暂无签名"}</p></div></div>
        <Separator className="my-6" />
        <div className="flex flex-col gap-3">{currentUserId !== id && relation?.relationStatus === "none" && <Button size="lg" onClick={() => void contactApi.createRequest(id, "你好，希望添加你为好友").then(refreshRelation)}><UserPlus className="mr-2 h-5 w-5" />添加好友</Button>}{relation?.relationStatus === "pending" && <Button disabled>好友申请待处理</Button>}{relation?.relationStatus === "friend" && <><Button size="lg" onClick={sendMessage}><MessageSquare className="mr-2 h-5 w-5" />发消息</Button><div className="grid grid-cols-2 gap-2"><Button variant="outline" onClick={() => void updateAlias()}>设置备注</Button><Button variant="outline" onClick={() => void contactApi.setFollow(id, !relation.isSpecialAttention).then(refreshRelation)}><Star className="mr-2 h-4 w-4" />{relation.isSpecialAttention ? "取消关注" : "特别关注"}</Button><Button variant="outline" onClick={() => void contactApi.deleteContact(id).then(refreshRelation)}><UserMinus className="mr-2 h-4 w-4" />删除好友</Button><Button variant="outline" className="text-destructive" onClick={() => void contactApi.setBlacklist(id, true, "用户主动拉黑").then(refreshRelation)}><Ban className="mr-2 h-4 w-4" />加入黑名单</Button></div></>}{relation?.relationStatus === "blocked" && <Button variant="outline" onClick={() => void contactApi.setBlacklist(id, false).then(refreshRelation)}>移出黑名单</Button>}<Button variant="outline" onClick={() => setShareOpen(true)}><Share2 className="mr-2 h-4 w-4" />分享联系人</Button><Button variant="secondary"><Phone className="mr-2 h-5 w-5" />音视频通话</Button></div>
      </div>
    </div>
    <ContactSelector open={shareOpen} onOpenChange={setShareOpen} onSelect={(selected) => void share(selected)} multiSelect={false} includeGroups title={`分享 ${user.name} 的名片`} />
  </>
}
