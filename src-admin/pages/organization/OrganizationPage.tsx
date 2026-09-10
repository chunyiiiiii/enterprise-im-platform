import { useCallback, useEffect, useMemo, useState } from "react"
import { Building2, Download, Plus, RefreshCw, Search, Upload, UserRoundPlus } from "lucide-react"
import type { DepartmentTreeNodeDTO, EnterpriseDTO, OrganizationUserDTO } from "@shared/contracts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { adminApi, type OrganizationUserInput } from "@/services/admin-api"
import { useAuthStore } from "@/stores/useAuthStore"
import { DepartmentTree } from "../../components/DepartmentTree"
import { MemberForm } from "../../components/MemberForm"

function flatten(nodes: DepartmentTreeNodeDTO[]): DepartmentTreeNodeDTO[] {
  return nodes.flatMap((node) => [node, ...flatten(node.children)])
}

export default function OrganizationPage() {
  const canWrite = useAuthStore((state) => state.hasPermission("organization:write"))
  const [enterprise, setEnterprise] = useState<EnterpriseDTO | null>(null)
  const [departments, setDepartments] = useState<DepartmentTreeNodeDTO[]>([])
  const [members, setMembers] = useState<OrganizationUserDTO[]>([])
  const [selectedId, setSelectedId] = useState<string>()
  const [keyword, setKeyword] = useState("")
  const [showMemberForm, setShowMemberForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    try {
      const [enterpriseResult, departmentResult, memberResult] = await Promise.all([adminApi.getEnterprise(), adminApi.listDepartments(), adminApi.listUsers({ pageSize: 100, keyword: keyword || undefined })])
      setEnterprise(enterpriseResult); setDepartments(departmentResult); setMembers(memberResult.items); setError("")
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "组织数据加载失败") }
  }, [keyword])
  useEffect(() => { void load() }, [load])
  const selected = useMemo(() => flatten(departments).find(({ id }) => id === selectedId), [departments, selectedId])
  const selectedDepartmentIds = useMemo(() => {
    if (!selected) return new Set<string>()
    return new Set(flatten([selected]).map((department) => department.id))
  }, [selected])
  const visibleMembers = selectedId ? members.filter(({ memberships }) => memberships.some(({ departmentId }) => selectedDepartmentIds.has(departmentId))) : members

  const addDepartment = async () => {
    const name = window.prompt("请输入部门名称")?.trim()
    if (!name) return
    await adminApi.createDepartment({ name, parentId: selectedId })
    setMessage("部门已创建"); await load()
  }
  const editDepartment = async (department: DepartmentTreeNodeDTO) => {
    const name = window.prompt("修改部门名称", department.name)?.trim()
    if (!name || name === department.name) return
    await adminApi.updateDepartment(department.id, { name }); await load()
  }
  const deleteDepartment = async (department: DepartmentTreeNodeDTO) => {
    if (!window.confirm(`确认删除“${department.name}”？仅空部门可以删除。`)) return
    try { await adminApi.deleteDepartment(department.id); if (selectedId === department.id) setSelectedId(undefined); await load() } catch (deleteError) { setError(deleteError instanceof Error ? deleteError.message : "删除失败") }
  }
  const createMember = async (input: OrganizationUserInput) => {
    setSubmitting(true)
    try { await adminApi.createOrganizationUser(input); setShowMemberForm(false); setMessage("成员创建成功"); await load() } finally { setSubmitting(false) }
  }
  const importCsv = async (file: File) => {
    const result = await adminApi.importOrganizationUsers(await file.text())
    setMessage(`导入完成：成功 ${result.created.length}，失败 ${result.failures.length}`); await load()
  }

  return (
    <div className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold">企业与组织管理</h1><p className="text-sm text-muted-foreground">维护部门层级、成员资料、账号状态与设备策略</p></div><Button variant="outline" onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />刷新</Button></div>
      {error && <div className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}{message && <div className="rounded-md bg-primary/10 px-4 py-3 text-sm text-primary">{message}</div>}
      {enterprise && <section className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-5"><div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10"><Building2 className="text-primary" /></div><div className="flex-1"><div className="font-semibold">{enterprise.name}</div><div className="text-sm text-muted-foreground">{enterprise.code} · {enterprise.memberCount} 名成员</div></div>{canWrite && <Button variant="outline" onClick={() => { const name = window.prompt("企业名称", enterprise.name)?.trim(); if (name) void adminApi.updateEnterprise({ name }).then(load) }}>编辑企业信息</Button>}</section>}
      {showMemberForm && <MemberForm departments={departments} submitting={submitting} onSubmit={createMember} onCancel={() => setShowMemberForm(false)} />}
      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <section className="rounded-xl border bg-card"><div className="flex items-center justify-between border-b p-3"><div className="font-medium">部门结构</div>{canWrite && <Button size="sm" variant="ghost" onClick={() => void addDepartment()}><Plus className="mr-1 h-4 w-4" />新增</Button>}</div><div className="p-2"><DepartmentTree departments={departments} selectedId={selectedId} editable={canWrite} onSelect={(department) => setSelectedId(department.id)} onEdit={(department) => void editDepartment(department)} onDelete={(department) => void deleteDepartment(department)} /></div></section>
        <section className="rounded-xl border bg-card"><div className="flex flex-wrap items-center gap-3 border-b p-4"><div className="font-medium">{selected?.name ?? "全部成员"}</div><div className="relative ml-auto w-60"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-9" value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="姓名、账号、手机号" /></div>{canWrite && <><Button onClick={() => setShowMemberForm(true)}><UserRoundPlus className="mr-2 h-4 w-4" />新增成员</Button><label><input type="file" accept=".csv,text/csv" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importCsv(file) }} /><span className="inline-flex h-10 cursor-pointer items-center rounded-md border px-4 text-sm"><Upload className="mr-2 h-4 w-4" />CSV 导入</span></label></>}</div><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-3">成员</th><th className="p-3">部门/职位</th><th className="p-3">状态</th><th className="p-3">设备策略</th><th className="p-3">操作</th></tr></thead><tbody>{visibleMembers.map((member) => <tr key={member.user.id} className="border-b"><td className="p-3"><div className="font-medium">{member.user.name}</div><div className="text-xs text-muted-foreground">{member.user.email || member.user.phone}</div></td><td className="p-3">{member.memberships.map(({ departmentName, jobTitle, isPrimary }) => <div key={departmentName}>{departmentName}{jobTitle ? ` · ${jobTitle}` : ""}{isPrimary ? "（主）" : ""}</div>)}</td><td className="p-3">{member.user.accountStatus}</td><td className="p-3">{member.user.multiDeviceEnabled ? `多端 / ${member.user.maxDevices} 台` : "单端登录"}</td><td className="p-3">{canWrite && member.user.id !== useAuthStore.getState().user?.id && <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => void adminApi.updateUserStatus(member.user.id, member.user.accountStatus === "active" ? "locked" : "active", member.user.accountStatus === "active" ? "后台冻结" : "后台恢复").then(load)}>{member.user.accountStatus === "active" ? "冻结" : "恢复"}</Button><Button size="sm" variant="ghost" className="text-destructive" onClick={() => { if (window.confirm(`删除成员 ${member.user.name}？`)) void adminApi.deleteOrganizationUser(member.user.id, "后台删除成员").then(load) }}>删除</Button></div>}</td></tr>)}</tbody></table>{visibleMembers.length === 0 && <div className="p-10 text-center text-muted-foreground">暂无匹配成员</div>}</div><div className="flex items-center justify-end gap-2 p-3 text-xs text-muted-foreground"><Download className="h-4 w-4" />CSV 模板字段：username, phone, name, department</div></section>
      </div>
    </div>
  )
}
