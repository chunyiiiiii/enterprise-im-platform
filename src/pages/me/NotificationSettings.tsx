import { useEffect, useState, type ReactNode } from "react"
import { useNavigate } from "react-router-dom"
import { ChevronLeft } from "lucide-react"
import type { NotificationSettingsDTO } from "@shared/contracts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { settingsApi } from "@/services/settings-api"

function Row({ label, description, children }: { label: string; description?: string; children: ReactNode }) { return <div className="flex items-center justify-between gap-4 border-b bg-background px-4 py-3"><span className="min-w-0"><b className="block text-sm">{label}</b>{description && <small className="text-muted-foreground">{description}</small>}</span>{children}</div> }

export default function NotificationSettings() {
  const navigate = useNavigate()
  const [value, setValue] = useState<NotificationSettingsDTO | null>(null)
  const [status, setStatus] = useState("正在加载…")
  useEffect(() => { void settingsApi.get().then((data) => { setValue(data.notification); setStatus("") }).catch((error) => setStatus(error instanceof Error ? error.message : "设置加载失败")) }, [])
  const update = <K extends keyof NotificationSettingsDTO>(key: K, next: NotificationSettingsDTO[K]) => {
    if (!value) return
    const optimistic = { ...value, [key]: next }; setValue(optimistic); setStatus("正在保存…")
    void settingsApi.updateNotification({ [key]: next } as Partial<NotificationSettingsDTO>).then((data) => { setValue(data.notification); setStatus("已保存") }).catch((error) => { setValue(value); setStatus(error instanceof Error ? error.message : "保存失败") })
  }
  const toggles: Array<[keyof NotificationSettingsDTO, string, string?]> = [
    ["receiveMessageNotifications", "接收新消息通知", "关闭后仅在打开应用时查看新消息"], ["receiveCallInvitations", "接收语音和视频通话邀请"], ["showMessagePreview", "通知显示消息详情"], ["soundEnabled", "声音"], ["vibrationEnabled", "振动"], ["desktopNotificationsEnabled", "桌面通知"], ["mentionNotificationsEnabled", "@我时单独提醒"], ["draftReminderEnabled", "草稿提醒"], ["doNotDisturbEnabled", "免打扰", "在设定时段内不发出声音和桌面通知"], ["doNotDisturbAllDay", "全天免打扰"],
  ]
  return <div className="flex h-full flex-col bg-muted/20"><header className="flex items-center gap-2 border-b bg-background p-3"><Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ChevronLeft /></Button><h1 className="font-semibold">新消息通知</h1><span className="ml-auto text-xs text-muted-foreground">{status}</span></header><main className="min-h-0 flex-1 overflow-y-auto py-4">{value && <div className="mx-auto max-w-2xl border-y">{toggles.map(([key, label, description]) => <Row key={key} label={label} description={description}><Switch checked={Boolean(value[key])} onCheckedChange={(checked) => update(key, checked as NotificationSettingsDTO[typeof key])} /></Row>)}<Row label="免打扰开始时间"><Input className="w-32" type="time" disabled={!value.doNotDisturbEnabled || value.doNotDisturbAllDay} value={value.doNotDisturbStart} onChange={(event) => update("doNotDisturbStart", event.target.value)} /></Row><Row label="免打扰结束时间"><Input className="w-32" type="time" disabled={!value.doNotDisturbEnabled || value.doNotDisturbAllDay} value={value.doNotDisturbEnd} onChange={(event) => update("doNotDisturbEnd", event.target.value)} /></Row></div>}</main></div>
}
