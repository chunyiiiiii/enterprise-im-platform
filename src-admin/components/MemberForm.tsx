import { useMemo, useState } from "react"
import type { DepartmentTreeNodeDTO } from "@shared/contracts"
import type { OrganizationUserInput } from "@/services/admin-api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

function flattenDepartments(nodes: DepartmentTreeNodeDTO[]): DepartmentTreeNodeDTO[] {
  return nodes.flatMap((node) => [node, ...flattenDepartments(node.children)])
}

export function MemberForm({ departments, submitting, onSubmit, onCancel }: {
  departments: DepartmentTreeNodeDTO[]
  submitting: boolean
  onSubmit: (input: OrganizationUserInput) => Promise<void>
  onCancel: () => void
}) {
  const options = useMemo(() => flattenDepartments(departments), [departments])
  const [form, setForm] = useState({ username: "", phone: "", email: "", password: "Welcome123!", name: "", employeeNumber: "", jobTitle: "", shortNumber: "", departmentId: options[0]?.id ?? "", maxDevices: 3, multiDeviceEnabled: true })
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    await onSubmit({
      username: form.username,
      phone: form.phone,
      email: form.email || null,
      password: form.password,
      name: form.name,
      employeeNumber: form.employeeNumber || null,
      jobTitle: form.jobTitle || null,
      shortNumber: form.shortNumber || null,
      maxDevices: form.maxDevices,
      multiDeviceEnabled: form.multiDeviceEnabled,
      memberships: [{ departmentId: form.departmentId, jobTitle: form.jobTitle || null, isPrimary: true }],
    })
  }
  return (
    <form className="grid gap-4 rounded-lg border bg-background p-5 md:grid-cols-2" onSubmit={(event) => void submit(event)}>
      <div className="md:col-span-2"><h3 className="font-semibold">新增企业成员</h3><p className="text-xs text-muted-foreground">创建后成员可使用账号和初始密码登录。</p></div>
      {([['name','姓名'],['username','用户名'],['phone','手机号'],['email','邮箱'],['employeeNumber','员工编号'],['jobTitle','职位'],['shortNumber','短号'],['password','初始密码']] as const).map(([key, label]) => <div key={key} className="space-y-1.5"><Label htmlFor={`member-${key}`}>{label}</Label><Input id={`member-${key}`} type={key === "password" ? "password" : "text"} value={form[key]} required={["name","username","phone","password"].includes(key)} onChange={(event) => setForm({ ...form, [key]: event.target.value })} /></div>)}
      <div className="space-y-1.5"><Label htmlFor="member-department">主部门</Label><select id="member-department" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.departmentId} onChange={(event) => setForm({ ...form, departmentId: event.target.value })}>{options.map((department) => <option key={department.id} value={department.id}>{department.path.map(({ name }) => name).join(" / ")}</option>)}</select></div>
      <div className="space-y-1.5"><Label htmlFor="member-max-devices">设备上限</Label><Input id="member-max-devices" type="number" min={1} max={20} value={form.maxDevices} onChange={(event) => setForm({ ...form, maxDevices: Number(event.target.value) })} /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.multiDeviceEnabled} onChange={(event) => setForm({ ...form, multiDeviceEnabled: event.target.checked })} />允许多端同时登录</label>
      <div className="flex justify-end gap-2 md:col-span-2"><Button type="button" variant="outline" onClick={onCancel}>取消</Button><Button disabled={submitting || !form.departmentId}>{submitting ? "创建中…" : "创建成员"}</Button></div>
    </form>
  )
}
