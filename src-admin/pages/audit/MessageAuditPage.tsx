import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { adminApi, type AdminMessageDTO, type RiskEventDTO, type SensitiveWordDTO } from "@/services/admin-api"
import { useAuthStore } from "@/stores/useAuthStore"
import { DataTable, type DataTableColumn } from "../../components/DataTable"

const messageTypeLabels: Record<string, string> = { text: "文字", image: "图片", voice: "语音", file: "文件", video: "视频", card: "名片", system: "系统消息", record: "合并记录" }
const statusLabels: Record<string, string> = { sent: "已发送", edited: "已编辑", recalled: "已撤回", blocked: "已拦截" }
const severityLabels: Record<string, string> = { info: "提示", low: "低", warning: "警告", medium: "中", high: "高", critical: "严重" }
const riskStatusLabels: Record<string, string> = { open: "待处理", resolved: "已解决", ignored: "已忽略" }
const riskTypeLabels: Record<string, string> = { sensitive_word: "敏感词命中", screenshot: "截屏事件", external_transfer: "外传风险", rapid_forward: "高频转发", complaint: "投诉事件" }

export default function MessageAuditPage() {
  const canAudit = useAuthStore((state) => state.hasPermission("message:audit"))
  const canRecall = useAuthStore((state) => state.hasPermission("message:recall"))
  const [messages, setMessages] = useState<AdminMessageDTO[]>([])
  const [words, setWords] = useState<SensitiveWordDTO[]>([])
  const [risks, setRisks] = useState<RiskEventDTO[]>([])
  const [keyword, setKeyword] = useState("")
  const [messageType, setMessageType] = useState("")
  const load = useCallback(() => void Promise.all([adminApi.listMessages({ pageSize: 100, keyword: keyword || undefined, type: messageType || undefined }), canAudit ? adminApi.listSensitiveWords() : Promise.resolve([]), canAudit ? adminApi.listRisks() : Promise.resolve([])]).then(([messageResult, wordResult, riskResult]) => { setMessages(messageResult.items); setWords(wordResult); setRisks(riskResult) }), [canAudit, keyword, messageType])
  useEffect(load, [load])

  const recall = async (id: string) => { const reason = window.prompt("管理员撤回原因"); if (!reason?.trim()) return; await adminApi.recallMessage(id, reason.trim()); load() }
  const addWord = async () => { const word = window.prompt("敏感词"); if (!word?.trim()) return; await adminApi.saveSensitiveWord({ word: word.trim(), replacement: "***", severity: "warning", enabled: true }); load() }
  const toggleWord = async (word: SensitiveWordDTO) => { await adminApi.saveSensitiveWord({ id: word.id, word: word.word, replacement: word.replacement, severity: word.severity, enabled: !word.enabled }); load() }
  const handleRisk = async (risk: RiskEventDTO, status: "resolved" | "ignored") => { const reason = window.prompt(status === "resolved" ? "请输入解决原因" : "请输入忽略原因"); if (!reason?.trim()) return; await adminApi.handleRisk(risk.id, status, reason.trim()); load() }

  const messageColumns: DataTableColumn<AdminMessageDTO>[] = [
    { key: "sender", header: "发送人", render: (row) => row.senderName },
    { key: "type", header: "类型", render: (row) => messageTypeLabels[row.type] ?? row.type },
    { key: "content", header: "正文/变更", render: (row) => <div className="max-w-lg"><div className="line-clamp-2">{row.content}</div>{row.edits[0] && <div className="mt-1 text-xs text-amber-600">编辑前：{row.edits[0].before}</div>}</div> },
    { key: "time", header: "时间", render: (row) => new Date(row.createdAt).toLocaleString() },
    { key: "action", header: "状态/操作", render: (row) => canRecall && row.status !== "recalled" ? <Button size="sm" variant="outline" onClick={() => void recall(row.id)}>管理撤回</Button> : statusLabels[row.status] ?? row.status },
  ]
  const wordColumns: DataTableColumn<SensitiveWordDTO>[] = [
    { key: "word", header: "敏感词", render: (row) => row.word }, { key: "replace", header: "替换", render: (row) => row.replacement ?? "—" }, { key: "severity", header: "级别", render: (row) => severityLabels[row.severity] ?? row.severity }, { key: "enabled", header: "状态", render: (row) => row.enabled ? "启用" : "停用" },
    { key: "action", header: "操作", render: (row) => <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => void toggleWord(row)}>{row.enabled ? "停用" : "启用"}</Button><Button size="sm" variant="destructive" onClick={() => void adminApi.deleteSensitiveWord(row.id, "后台删除敏感词").then(load)}>删除</Button></div> },
  ]
  const riskColumns: DataTableColumn<RiskEventDTO>[] = [
    { key: "type", header: "风险类型", render: (row) => riskTypeLabels[row.type] ?? row.type }, { key: "level", header: "级别", render: (row) => severityLabels[row.severity] ?? row.severity }, { key: "status", header: "状态", render: (row) => riskStatusLabels[row.status] ?? row.status }, { key: "time", header: "发生时间", render: (row) => new Date(row.createdAt).toLocaleString() },
    { key: "action", header: "处置", render: (row) => row.status === "open" ? <div className="flex gap-2"><Button size="sm" onClick={() => void handleRisk(row, "resolved")}>标记已解决</Button><Button size="sm" variant="outline" onClick={() => void handleRisk(row, "ignored")}>忽略</Button></div> : "—" },
  ]
  const messageFilters = <div className="flex flex-wrap gap-2"><Input className="w-56" placeholder="搜索消息关键词" value={keyword} onChange={(event) => setKeyword(event.target.value)} /><select className="h-10 rounded-md border bg-background px-3 text-sm" value={messageType} onChange={(event) => setMessageType(event.target.value)}><option value="">全部类型</option>{Object.entries(messageTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>

  return <div className="space-y-5"><div><h2 className="text-2xl font-semibold">消息审计与风险中心</h2><p className="text-sm text-muted-foreground">消息检索、编辑记录、管理撤回、敏感词和风险处置</p></div><Tabs defaultValue="messages"><TabsList><TabsTrigger value="messages">消息审计</TabsTrigger>{canAudit && <TabsTrigger value="words">敏感词</TabsTrigger>}{canAudit && <TabsTrigger value="risks">风险事件</TabsTrigger>}</TabsList><TabsContent value="messages"><DataTable rows={messages} columns={messageColumns} rowKey={(row) => row.id} actions={messageFilters} /></TabsContent><TabsContent value="words"><DataTable rows={words} columns={wordColumns} rowKey={(row) => row.id} actions={<Button onClick={() => void addWord()}>新增敏感词</Button>} /></TabsContent><TabsContent value="risks"><DataTable rows={risks} columns={riskColumns} rowKey={(row) => row.id} /></TabsContent></Tabs></div>
}
