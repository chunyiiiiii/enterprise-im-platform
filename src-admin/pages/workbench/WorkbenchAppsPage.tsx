import { useCallback, useEffect, useState } from "react"
import type { WorkspaceAppDTO } from "@shared/contracts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { adminApi } from "@/services/admin-api"
import { useAuthStore } from "@/stores/useAuthStore"

export default function WorkbenchAppsPage() {
  const canWrite = useAuthStore((state) => state.hasPermission("workbench:write")); const [items, setItems] = useState<WorkspaceAppDTO[]>([]); const [draft, setDraft] = useState({ name: "", url: "", order: 0 })
  const load = useCallback(() => void adminApi.listWorkspaceApps().then(setItems), []); useEffect(load, [load])
  const save = async (app: WorkspaceAppDTO) => { await adminApi.saveWorkspaceApp(app); load() }
  const create = async () => { if (!draft.name || !draft.url) return; await adminApi.saveWorkspaceApp({ ...draft, iconUrl: null, enabled: true, visibleDepartmentIds: [], visibleRoleCodes: [], visibleUserIds: [] }); setDraft({ name: "", url: "", order: items.length }); load() }
  return <div className="space-y-5"><div><h2 className="text-2xl font-semibold">企业工作台应用</h2><p className="text-sm text-muted-foreground">应用地址、启停、排序以及部门/角色/成员可见范围</p></div>{canWrite && <section className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-[1fr_2fr_120px_auto]"><Input placeholder="应用名称" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /><Input placeholder="https:// 或站内 /path" value={draft.url} onChange={(event) => setDraft({ ...draft, url: event.target.value })} /><Input type="number" value={draft.order} onChange={(event) => setDraft({ ...draft, order: Number(event.target.value) })} /><Button onClick={() => void create()}>新增应用</Button></section>}<div className="grid gap-4 lg:grid-cols-2">{items.map((app) => <article key={app.id} className="rounded-xl border bg-card p-5"><div className="flex items-start justify-between"><div><h3 className="font-semibold">{app.name}</h3><a href={app.url} className="text-xs text-primary" target="_blank" rel="noreferrer">{app.url}</a></div><Switch disabled={!canWrite} checked={app.enabled} onCheckedChange={(enabled) => void save({ ...app, enabled })} /></div><div className="mt-4 grid grid-cols-3 gap-3 text-xs"><span>排序 {app.order}</span><span>部门 {app.visibleDepartmentIds.length}</span><span>成员 {app.visibleUserIds.length}</span></div>{canWrite && <div className="mt-4 flex gap-2"><Button size="sm" variant="outline" onClick={() => { const name = window.prompt("应用名称", app.name); if (name) void save({ ...app, name }) }}>编辑名称</Button><Button size="sm" variant="outline" onClick={() => void save({ ...app, order: Math.max(0, app.order - 1) })}>上移</Button></div>}</article>)}</div>{items.length === 0 && <div className="p-16 text-center text-muted-foreground">暂无工作台应用</div>}</div>
}
