import { useCallback, useEffect, useState } from "react"
import { Download, Eye, RefreshCw, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { adminApi, type AdminFileDTO } from "@/services/admin-api"
import { useAuthStore } from "@/stores/useAuthStore"
import { DataTable, type DataTableColumn } from "../../components/DataTable"

const size = (value: number) => `${(value / 1024 / 1024).toFixed(2)} MB`

export default function ResourcesPage() {
  const canDelete = useAuthStore((state) => state.hasPermission("file:delete"))
  const [items, setItems] = useState<AdminFileDTO[]>([])
  const [keyword, setKeyword] = useState("")
  const [error, setError] = useState("")
  const load = useCallback(() => void adminApi.listFiles({ pageSize: 100, keyword: keyword || undefined }).then((result) => { setItems(result.items); setError("") }).catch((reason) => setError(reason instanceof Error ? reason.message : "资源加载失败")), [keyword])
  useEffect(load, [load])

  const access = async (file: AdminFileDTO, action: "preview" | "download") => {
    try {
      const ticket = await adminApi.accessFile(file.id, action)
      const link = document.createElement("a")
      link.href = ticket.url
      link.target = action === "preview" ? "_blank" : "_self"
      if (action === "download") link.download = file.name
      link.rel = "noopener noreferrer"
      link.click()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "文件访问失败") }
  }
  const dispose = async (file: AdminFileDTO) => {
    const reason = window.prompt("请输入资源处置原因")
    if (!reason) return
    try { await adminApi.deleteFile(file.id, reason); load() } catch (cause) { setError(cause instanceof Error ? cause.message : "处置失败") }
  }
  const columns: DataTableColumn<AdminFileDTO>[] = [
    { key: "file", header: "资源", render: (row) => <><b>{row.name}</b><div className="text-xs text-muted-foreground">{row.mimeType}</div></> },
    { key: "owner", header: "上传者", render: (row) => row.ownerName },
    { key: "size", header: "大小", render: (row) => size(row.size) },
    { key: "refs", header: "引用/传输", render: (row) => `${row.messageReferences} 条消息 / ${row.transferCount} 次` },
    { key: "time", header: "上传时间", render: (row) => new Date(row.createdAt).toLocaleString() },
    { key: "action", header: "操作", render: (row) => <div className="flex gap-1"><Button size="icon" variant="ghost" title="预览" onClick={() => void access(row, "preview")}><Eye className="h-4 w-4" /></Button><Button size="icon" variant="ghost" title="下载" onClick={() => void access(row, "download")}><Download className="h-4 w-4" /></Button>{canDelete && <Button size="icon" variant="ghost" className="text-destructive" title="处置" onClick={() => void dispose(row)}><Trash2 className="h-4 w-4" /></Button>}</div> },
  ]
  return <div className="space-y-5"><div><h2 className="text-2xl font-semibold">文件与媒体资源库</h2><p className="text-sm text-muted-foreground">资源归属、消息引用、传输记录与安全处置</p></div>{error && <p className="rounded bg-destructive/10 p-3 text-destructive">{error}</p>}<div className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl border bg-card p-4"><span className="text-sm text-muted-foreground">资源数量</span><b className="mt-2 block text-2xl">{items.length}</b></div><div className="rounded-xl border bg-card p-4"><span className="text-sm text-muted-foreground">当前列表容量</span><b className="mt-2 block text-2xl">{size(items.reduce((sum, item) => sum + item.size, 0))}</b></div><div className="rounded-xl border bg-card p-4"><span className="text-sm text-muted-foreground">消息引用</span><b className="mt-2 block text-2xl">{items.reduce((sum, item) => sum + item.messageReferences, 0)}</b></div></div><DataTable rows={items} columns={columns} rowKey={(row) => row.id} filter={keyword} onFilterChange={setKeyword} actions={<Button variant="outline" onClick={load}><RefreshCw className="mr-2 h-4 w-4" />刷新</Button>} /></div>
}
