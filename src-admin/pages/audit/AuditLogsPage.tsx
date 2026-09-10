import { useCallback, useEffect, useState } from "react"
import type { AuditLogDTO } from "@shared/contracts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { adminApi } from "@/services/admin-api"
import { DataTable, type DataTableColumn } from "../../components/DataTable"

export default function AuditLogsPage() {
  const [items, setItems] = useState<AuditLogDTO[]>([])
  const [actor, setActor] = useState("")
  const [action, setAction] = useState("")
  const [detail, setDetail] = useState<AuditLogDTO | null>(null)
  const load = useCallback(() => void adminApi.listAuditLogs({ pageSize: 100, actor: actor || undefined, action: action || undefined }).then((result) => setItems(result.items)), [action, actor])
  useEffect(load, [load])
  const columns: DataTableColumn<AuditLogDTO>[] = [{ key: "actor", header: "操作者", render: (row) => row.actorName }, { key: "action", header: "动作", render: (row) => <code>{row.action}</code> }, { key: "resource", header: "资源", render: (row) => `${row.resourceType} / ${row.resourceId ?? "—"}` }, { key: "reason", header: "原因", render: (row) => row.reason ?? "—" }, { key: "time", header: "时间", render: (row) => new Date(row.createdAt).toLocaleString() }, { key: "detail", header: "详情", render: (row) => <Button size="sm" variant="outline" onClick={() => setDetail(row)}>查看前后值</Button> }]
  const filters = <div className="flex flex-wrap gap-2"><Input className="w-48" placeholder="操作者姓名或账号" value={actor} onChange={(event) => setActor(event.target.value)} /><Input className="w-48" placeholder="动作，如 group" value={action} onChange={(event) => setAction(event.target.value)} /></div>
  return <div className="space-y-5"><div><h2 className="text-2xl font-semibold">后台审计日志</h2><p className="text-sm text-muted-foreground">敏感管理操作、原因、请求 ID 与配置前后值</p></div><DataTable rows={items} columns={columns} rowKey={(row) => row.id} actions={filters} />{detail && <section className="rounded-xl border bg-card p-5"><div className="flex justify-between"><h3 className="font-semibold">{detail.action} · {detail.requestId}</h3><Button size="sm" variant="ghost" onClick={() => setDetail(null)}>关闭</Button></div><div className="mt-4 grid gap-4 lg:grid-cols-2"><pre className="max-h-80 overflow-auto rounded bg-muted p-3 text-xs">变更前：{JSON.stringify(detail.before, null, 2)}</pre><pre className="max-h-80 overflow-auto rounded bg-muted p-3 text-xs">变更后：{JSON.stringify(detail.after, null, 2)}</pre></div></section>}</div>
}
