import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Building2, ChevronDown, ChevronRight, Folder, RefreshCw, Users } from "lucide-react"
import type {
  DepartmentTreeNodeDTO,
  EnterpriseDTO,
  OrganizationSearchDTO,
  OrganizationUserDTO,
} from "@shared/contracts"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { organizationApi } from "@/services/organization-api"

function MemberResult({ member }: { member: OrganizationUserDTO }) {
  const navigate = useNavigate()
  const primary = member.memberships.find(({ isPrimary }) => isPrimary)
  return (
    <button className="flex w-full items-center gap-3 border-b px-4 py-3 text-left hover:bg-muted/50" onClick={() => navigate(`/contact/profile/${member.user.id}`)}>
      <div className="relative">
        <Avatar><AvatarImage src={member.user.avatarUrl ?? undefined} /><AvatarFallback>{member.user.name[0]}</AvatarFallback></Avatar>
        <span className={cn("absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-background", member.user.presence === "online" ? "bg-green-500" : member.user.presence === "busy" ? "bg-orange-500" : member.user.presence === "away" ? "bg-yellow-500" : "bg-slate-400")} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{member.user.name}</div>
        <div className="truncate text-xs text-muted-foreground">{primary?.departmentName}{primary?.jobTitle ? ` · ${primary.jobTitle}` : ""}</div>
      </div>
      <span className="text-xs text-muted-foreground">{member.user.deviceCount} 台设备</span>
    </button>
  )
}

function DepartmentNode({ node, level = 0 }: { node: DepartmentTreeNodeDTO; level?: number }) {
  const navigate = useNavigate()
  const [expanded, setExpanded] = useState(level === 0)
  const hasChildren = node.children.length > 0
  return (
    <div>
      <div className="flex items-center gap-2 py-3 pr-4 hover:bg-muted/50" style={{ paddingLeft: `${16 + level * 18}px` }}>
        <button className="rounded p-0.5" aria-label={expanded ? "收起部门" : "展开部门"} onClick={() => setExpanded((value) => !value)} disabled={!hasChildren}>
          {hasChildren ? expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" /> : <span className="block h-4 w-4" />}
        </button>
        <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => navigate(`/contact/organization/${node.id}`)}>
          <Folder className="h-5 w-5 shrink-0 fill-blue-100 text-blue-500" />
          <span className="truncate text-sm font-medium">{node.name}</span>
          <span className="ml-auto text-xs text-muted-foreground">{node.memberCount} 人</span>
        </button>
      </div>
      {expanded && node.children.map((child) => <DepartmentNode key={child.id} node={child} level={level + 1} />)}
    </div>
  )
}

export function OrganizationTree({ keyword }: { keyword: string }) {
  const navigate = useNavigate()
  const [enterprise, setEnterprise] = useState<EnterpriseDTO | null>(null)
  const [departments, setDepartments] = useState<DepartmentTreeNodeDTO[]>([])
  const [search, setSearch] = useState<OrganizationSearchDTO | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const refresh = () => setReloadKey((value) => value + 1)
    window.addEventListener("focus", refresh)
    return () => window.removeEventListener("focus", refresh)
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError("")
    const timer = window.setTimeout(async () => {
      try {
        if (keyword.trim()) {
          const result = await organizationApi.search(keyword.trim())
          if (active) setSearch(result)
        } else {
          const [enterpriseResult, departmentResult] = await Promise.all([
            organizationApi.getEnterprise(),
            organizationApi.listDepartments(),
          ])
          if (active) {
            setEnterprise(enterpriseResult)
            setDepartments(departmentResult)
            setSearch(null)
          }
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "组织架构加载失败")
      } finally {
        if (active) setLoading(false)
      }
    }, keyword.trim() ? 250 : 0)
    return () => { active = false; window.clearTimeout(timer) }
  }, [keyword, reloadKey])

  if (loading) return <div className="p-8 text-center text-sm text-muted-foreground">正在加载组织架构…</div>
  if (error) return <div className="flex flex-col items-center gap-3 p-8 text-center text-sm text-destructive"><span>{error}</span><Button variant="outline" size="sm" onClick={() => setReloadKey((value) => value + 1)}><RefreshCw className="mr-2 h-4 w-4" />重试</Button></div>

  if (search) {
    const empty = search.departments.length === 0 && search.members.length === 0
    return empty ? <div className="p-10 text-center text-sm text-muted-foreground">没有找到匹配的部门或成员</div> : (
      <div>
        {search.departments.length > 0 && <><div className="bg-muted/30 px-4 py-2 text-xs font-semibold text-muted-foreground">部门</div>{search.departments.map((department) => <button key={department.id} className="flex w-full items-center gap-3 border-b px-4 py-3 text-left hover:bg-muted/50" onClick={() => navigate(`/contact/organization/${department.id}`)}><Folder className="h-5 w-5 text-blue-500" /><span className="flex-1">{department.name}</span><span className="text-xs text-muted-foreground">{department.path.map(({ name }) => name).join(" / ")}</span></button>)}</>}
        {search.members.length > 0 && <><div className="bg-muted/30 px-4 py-2 text-xs font-semibold text-muted-foreground">成员</div>{search.members.map((member) => <MemberResult key={member.user.id} member={member} />)}</>}
      </div>
    )
  }

  return (
    <div className="pb-4">
      <div className="flex items-center gap-3 border-b bg-muted/10 px-4 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10"><Building2 className="h-5 w-5 text-primary" /></div>
        <div className="min-w-0 flex-1"><div className="truncate font-semibold">{enterprise?.name}</div><div className="text-xs text-muted-foreground">企业代码 {enterprise?.code}</div></div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground"><Users className="h-4 w-4" />{enterprise?.memberCount} 人</div>
      </div>
      {departments.length > 0 ? departments.map((node) => <DepartmentNode key={node.id} node={node} />) : <div className="p-10 text-center text-sm text-muted-foreground">暂未建立部门</div>}
    </div>
  )
}
