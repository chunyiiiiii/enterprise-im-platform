import { useCallback, useEffect, useMemo, useState } from "react"
import { Check, RefreshCw, Search, UserRound } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { adminApi, type AdminGroupCandidateDTO, type AdminGroupDTO } from "@/services/admin-api"
import { useAuthStore } from "@/stores/useAuthStore"
import { DataTable, type DataTableColumn } from "../../components/DataTable"

type MemberAction = { mode: "add" | "remove" | "transfer"; group: AdminGroupDTO }

export default function GroupsPage() {
  const canWrite = useAuthStore((state) => state.hasPermission("group:write"))
  const [items, setItems] = useState<AdminGroupDTO[]>([])
  const [keyword, setKeyword] = useState("")
  const [notice, setNotice] = useState("")
  const [memberAction, setMemberAction] = useState<MemberAction | null>(null)
  const [organizationUsers, setOrganizationUsers] = useState<AdminGroupCandidateDTO[]>([])
  const [memberQuery, setMemberQuery] = useState("")
  const [selectedUserId, setSelectedUserId] = useState("")
  const load = useCallback(() => void adminApi.listGroups({ pageSize: 100, keyword }).then((result) => setItems(result.items)), [keyword])
  useEffect(load, [load])
  useEffect(() => { if (memberAction?.mode === "add") void adminApi.listGroupMemberCandidates(memberAction.group.id).then(setOrganizationUsers) }, [memberAction])

  const reason = (label: string) => window.prompt(`${label}，请输入管理原因`, "后台群治理")
  const announce = async (group: AdminGroupDTO) => { const content = window.prompt(`发布到“${group.name}”的置顶公告`, group.announcement?.content ?? ""); if (!content?.trim()) return; const why = reason("发布群公告"); if (!why?.trim()) return; await adminApi.publishGroupAnnouncement(group.id, content.trim(), true, why.trim()); setNotice("群公告已发布，在线 Web 端将自动同步"); load() }
  const dissolve = async (group: AdminGroupDTO) => { const why = reason(`确认解散“${group.name}”`); if (!why?.trim()) return; await adminApi.dissolveGroup(group.id, why.trim()); setNotice("群聊已解散并记录审计日志"); load() }
  const openMemberAction = (mode: MemberAction["mode"], group: AdminGroupDTO) => { setMemberAction({ mode, group }); setMemberQuery(""); setSelectedUserId("") }
  const candidates = useMemo(() => {
    if (!memberAction) return []
    if (memberAction.mode === "add") return organizationUsers.map((item) => ({ id: item.id, name: item.name, avatar: item.avatarUrl, detail: item.detail }))
    return memberAction.group.members.filter((member) => member.userId !== memberAction.group.ownerId).map((member) => ({ id: member.userId, name: member.name, avatar: null, detail: member.role === "admin" ? "群管理员" : "群成员" }))
  }, [memberAction, organizationUsers])
  const filteredCandidates = candidates.filter((item) => !memberQuery || item.name.toLowerCase().includes(memberQuery.toLowerCase()) || item.detail.toLowerCase().includes(memberQuery.toLowerCase()))
  const confirmMemberAction = async () => {
    if (!memberAction || !selectedUserId) return
    const label = memberAction.mode === "add" ? "添加群成员" : memberAction.mode === "remove" ? "移除群成员" : "转让群主"
    const why = reason(label)
    if (!why?.trim()) return
    if (memberAction.mode === "add") await adminApi.addGroupMember(memberAction.group.id, selectedUserId, why.trim())
    else if (memberAction.mode === "remove") await adminApi.removeGroupMember(memberAction.group.id, selectedUserId, why.trim())
    else await adminApi.transferGroupOwner(memberAction.group.id, selectedUserId, why.trim())
    setNotice(`${label}成功`); setMemberAction(null); load()
  }
  const columns: DataTableColumn<AdminGroupDTO>[] = [
    { key: "group", header: "群聊", render: (row) => <><b>{row.name}</b><div className="text-xs text-muted-foreground">群号 {row.number}</div></> }, { key: "owner", header: "群主", render: (row) => row.ownerName }, { key: "members", header: "成员", render: (row) => <span title={row.members.map((member) => member.name).join("、")}>{row.memberCount} 人 / 在线 {row.onlineCount}</span> }, { key: "policy", header: "加入策略", render: (row) => row.joinPolicy }, { key: "announcement", header: "公告", render: (row) => <span className="line-clamp-2 max-w-xs">{row.announcement?.content ?? "暂无"}</span> },
    { key: "actions", header: "操作", render: (row) => canWrite ? <div className="flex flex-wrap gap-1"><Button size="sm" variant="outline" onClick={() => openMemberAction("add", row)}>加成员</Button><Button size="sm" variant="outline" onClick={() => openMemberAction("remove", row)}>移成员</Button><Button size="sm" variant="outline" onClick={() => openMemberAction("transfer", row)}>转群主</Button><Button size="sm" variant="outline" onClick={() => void announce(row)}>发公告</Button><Button size="sm" variant="destructive" onClick={() => void dissolve(row)}>解散</Button></div> : "只读" },
  ]
  const actionTitle = memberAction?.mode === "add" ? "从企业组织选择成员" : memberAction?.mode === "remove" ? "选择要移除的群成员" : "选择新群主"
  return <div className="space-y-5"><div><h2 className="text-2xl font-semibold">群聊高级管理</h2><p className="text-sm text-muted-foreground">群主、成员、在线数、公告与群生命周期治理</p></div>{notice && <p className="rounded bg-primary/10 p-3 text-primary">{notice}</p>}<DataTable rows={items} columns={columns} rowKey={(row) => row.id} filter={keyword} onFilterChange={setKeyword} actions={<Button variant="outline" onClick={load}><RefreshCw className="mr-2 h-4 w-4" />刷新</Button>} emptyText="暂无群聊" />
    <Dialog open={Boolean(memberAction)} onOpenChange={(open) => { if (!open) setMemberAction(null) }}><DialogContent className="max-w-md"><DialogHeader><DialogTitle>{actionTitle}</DialogTitle></DialogHeader><div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="搜索姓名或部门" value={memberQuery} onChange={(event) => setMemberQuery(event.target.value)} /></div><ScrollArea className="h-80 rounded border"><div className="p-2">{filteredCandidates.map((item) => <button key={item.id} type="button" className={`flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted ${selectedUserId === item.id ? "bg-primary/10" : ""}`} onClick={() => setSelectedUserId(item.id)}><div className={`flex h-5 w-5 items-center justify-center rounded-full border ${selectedUserId === item.id ? "border-primary bg-primary text-primary-foreground" : ""}`}>{selectedUserId === item.id && <Check className="h-3 w-3" />}</div><Avatar><AvatarImage src={item.avatar ?? undefined} /><AvatarFallback>{item.name[0] || <UserRound className="h-4 w-4" />}</AvatarFallback></Avatar><div className="min-w-0 flex-1"><div className="font-medium">{item.name}</div><div className="truncate text-xs text-muted-foreground">{item.detail}</div></div></button>)}{filteredCandidates.length === 0 && <div className="p-12 text-center text-sm text-muted-foreground">暂无可选成员</div>}</div></ScrollArea><DialogFooter><Button variant="outline" onClick={() => setMemberAction(null)}>取消</Button><Button disabled={!selectedUserId} onClick={() => void confirmMemberAction()}>确定</Button></DialogFooter></DialogContent></Dialog>
  </div>
}
