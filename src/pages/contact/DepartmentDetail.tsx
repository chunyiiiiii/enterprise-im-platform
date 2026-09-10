import { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { ChevronLeft, ChevronRight, Search } from "lucide-react"
import type { DepartmentDTO, OrganizationMemberDTO } from "@shared/contracts"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { organizationApi } from "@/services/organization-api"

export default function DepartmentDetail() {
  const { departmentId = "" } = useParams()
  const navigate = useNavigate()
  const [department, setDepartment] = useState<DepartmentDTO | null>(null)
  const [members, setMembers] = useState<OrganizationMemberDTO[]>([])
  const [keyword, setKeyword] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(async () => {
      setLoading(true)
      try {
        const [departmentResult, memberResult] = await Promise.all([
          organizationApi.getDepartment(departmentId),
          organizationApi.listDepartmentMembers(departmentId, { pageSize: 100, keyword: keyword || undefined }),
        ])
        if (active) { setDepartment(departmentResult); setMembers(memberResult.items); setError("") }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "部门加载失败")
      } finally {
        if (active) setLoading(false)
      }
    }, keyword ? 250 : 0)
    return () => { active = false; window.clearTimeout(timer) }
  }, [departmentId, keyword])

  return (
    <div className="flex h-full flex-col bg-background">
      <header className="border-b bg-background px-4 py-3">
        <div className="flex items-center gap-2"><Button size="icon" variant="ghost" onClick={() => navigate("/contact")}><ChevronLeft className="h-5 w-5" /></Button><div><h1 className="font-semibold">{department?.name ?? "部门详情"}</h1><div className="flex items-center text-xs text-muted-foreground">{department?.path.map((item, index) => <span key={item.id} className="flex items-center"><button onClick={() => navigate(`/contact/organization/${item.id}`)}>{item.name}</button>{index < department.path.length - 1 && <ChevronRight className="mx-1 h-3 w-3" />}</span>)}</div></div></div>
        <div className="relative mt-3"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input value={keyword} onChange={(event) => setKeyword(event.target.value)} className="pl-9" placeholder="搜索本部门及下级部门成员" /></div>
      </header>
      <ScrollArea className="flex-1">
        {loading ? <div className="p-10 text-center text-sm text-muted-foreground">正在加载成员…</div> : error ? <div className="p-10 text-center text-sm text-destructive">{error}</div> : members.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">该部门及下级部门暂无成员</div> : members.map((member) => (
          <button key={member.user.id} className="flex w-full items-center gap-3 border-b px-4 py-3 text-left hover:bg-muted/50" onClick={() => navigate(`/contact/profile/${member.user.id}`)}>
            <div className="relative"><Avatar><AvatarImage src={member.user.avatarUrl ?? undefined} /><AvatarFallback>{member.user.name[0]}</AvatarFallback></Avatar><span className={cn("absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-background", member.user.presence === "online" ? "bg-green-500" : member.user.presence === "busy" ? "bg-orange-500" : "bg-slate-400")} /></div>
            <div className="min-w-0 flex-1"><div className="flex items-center gap-2 font-medium">{member.user.name}{member.isDepartmentManager && <span className="rounded bg-primary/10 px-1.5 text-[10px] text-primary">负责人</span>}{member.isPrimary && <span className="rounded bg-muted px-1.5 text-[10px] text-muted-foreground">主部门</span>}</div><div className="truncate text-xs text-muted-foreground">{member.jobTitle ?? member.user.jobTitle ?? "暂无职位"}</div></div>
            <div className="text-right text-xs text-muted-foreground"><div>{member.user.presence === "online" ? "在线" : member.user.presence === "busy" ? "忙碌" : member.user.presence === "away" ? "离开" : "离线"}</div><div>{member.deviceCount} 台设备</div></div>
          </button>
        ))}
      </ScrollArea>
    </div>
  )
}
