import { useCallback, useEffect, useState } from "react"
import type { PermissionCode, RoleDTO, SystemSettingsDTO } from "@shared/contracts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { adminApi, type ReleaseVersionDTO } from "@/services/admin-api"
import { useAuthStore } from "@/stores/useAuthStore"

const permissionCatalog: PermissionCode[] = ["dashboard:read", "organization:read", "organization:write", "user:read", "user:write", "contact:read", "contact:write", "group:read", "group:write", "message:read", "message:audit", "message:recall", "file:read", "file:delete", "workbench:read", "workbench:write", "system:read", "system:write", "audit:read"]
const permissionLabels: Record<PermissionCode, string> = { "dashboard:read": "查看数据大盘", "organization:read": "查看组织架构", "organization:write": "管理组织架构", "user:read": "查看用户", "user:write": "管理用户", "contact:read": "查看好友关系", "contact:write": "管理好友关系", "group:read": "查看群聊", "group:write": "管理群聊", "message:read": "查看消息", "message:audit": "内容安全审计", "message:recall": "管理员撤回消息", "file:read": "查看企业资源", "file:delete": "处置企业资源", "workbench:read": "查看工作台配置", "workbench:write": "管理工作台配置", "system:read": "查看系统配置", "system:write": "管理系统配置", "audit:read": "查看审计日志" }

export default function SystemSettingsPage() {
  const canWrite = useAuthStore((state) => state.hasPermission("system:write"))
  const [settings, setSettings] = useState<SystemSettingsDTO | null>(null)
  const [roles, setRoles] = useState<RoleDTO[]>([])
  const [versions, setVersions] = useState<ReleaseVersionDTO[]>([])
  const [notice, setNotice] = useState("")
  const load = useCallback(() => void Promise.all([adminApi.getSystemSettings(), adminApi.listRoles(), adminApi.listVersions()]).then(([nextSettings, nextRoles, nextVersions]) => { setSettings(nextSettings); setRoles(nextRoles); setVersions(nextVersions) }), [])
  useEffect(load, [load])

  const saveSettings = async () => {
    if (!settings) return
    setSettings(await adminApi.updateSystemSettings(settings))
    setNotice("系统配置已保存并记录审计日志")
  }
  const togglePermission = async (role: RoleDTO, permission: PermissionCode) => {
    const permissions = role.permissions.includes(permission) ? role.permissions.filter((item) => item !== permission) : [...role.permissions, permission]
    const updated = await adminApi.updateRolePermissions(role.id, permissions)
    setRoles((current) => current.map((item) => item.id === role.id ? updated : item))
    setNotice("角色权限已更新，相关管理员重新登录后生效")
  }
  const publishVersion = async () => {
    const version = window.prompt("Web 版本号", "0.2.0")
    if (!version) return
    await adminApi.saveVersion({ platform: "web", version, buildNumber: Math.floor(Date.now() / 1000), forceUpdate: false, published: true, releaseNotes: "后台发布" })
    load()
  }
  if (!settings) return <div className="p-16 text-center text-muted-foreground">正在加载系统配置…</div>

  return <div className="space-y-5">
    <div><h2 className="text-2xl font-semibold">系统、版本与角色</h2><p className="text-sm text-muted-foreground">企业群与文件策略、协议隐私、版本发布和后台 RBAC</p></div>
    {notice && <p className="rounded bg-primary/10 p-3 text-primary">{notice}</p>}
    <Tabs defaultValue="system">
      <TabsList><TabsTrigger value="system">系统配置</TabsTrigger><TabsTrigger value="versions">版本发布</TabsTrigger><TabsTrigger value="roles">角色权限</TabsTrigger></TabsList>
      <TabsContent value="system"><section className="grid gap-4 rounded-xl border bg-card p-5 md:grid-cols-2">
        <label><span className="text-sm">企业名称</span><Input disabled={!canWrite} value={settings.enterpriseName} onChange={(event) => setSettings({ ...settings, enterpriseName: event.target.value })} /></label>
        <label><span className="text-sm">单用户最大群数</span><Input type="number" disabled={!canWrite} value={settings.maxGroupsPerUser} onChange={(event) => setSettings({ ...settings, maxGroupsPerUser: Number(event.target.value) })} /></label>
        <label><span className="text-sm">单群最大成员</span><Input type="number" disabled={!canWrite} value={settings.maxGroupMembers} onChange={(event) => setSettings({ ...settings, maxGroupMembers: Number(event.target.value) })} /></label>
        <label><span className="text-sm">最大文件字节数</span><Input type="number" disabled={!canWrite} value={settings.maxFileSize} onChange={(event) => setSettings({ ...settings, maxFileSize: Number(event.target.value) })} /></label>
        <label className="flex items-center justify-between rounded border p-3"><span>允许普通用户建群</span><Switch disabled={!canWrite} checked={settings.allowUserCreateGroup} onCheckedChange={(value) => setSettings({ ...settings, allowUserCreateGroup: value })} /></label>
        <label><span className="text-sm">禁止扩展名（逗号分隔）</span><Input disabled={!canWrite} value={settings.blockedFileExtensions.join(",")} onChange={(event) => setSettings({ ...settings, blockedFileExtensions: event.target.value.split(",").map((item) => item.trim()).filter(Boolean) })} /></label>
        <label className="md:col-span-2"><span className="text-sm">用户协议</span><textarea disabled={!canWrite} className="mt-1 min-h-24 w-full rounded border bg-background p-3 text-sm" value={settings.userAgreement} onChange={(event) => setSettings({ ...settings, userAgreement: event.target.value })} /></label>
        <label className="md:col-span-2"><span className="text-sm">隐私政策</span><textarea disabled={!canWrite} className="mt-1 min-h-24 w-full rounded border bg-background p-3 text-sm" value={settings.privacyPolicy} onChange={(event) => setSettings({ ...settings, privacyPolicy: event.target.value })} /></label>
        {canWrite && <Button onClick={() => void saveSettings()}>保存系统配置</Button>}
      </section></TabsContent>
      <TabsContent value="versions"><div className="space-y-3">{canWrite && <Button onClick={() => void publishVersion()}>发布 Web 版本</Button>}{versions.map((version) => <div key={version.id} className="flex justify-between rounded-xl border bg-card p-4"><div><b>{version.platform} {version.version}</b><p className="text-xs text-muted-foreground">Build {version.buildNumber} · {version.releaseNotes || "暂无说明"}</p></div><span>{version.forceUpdate ? "强制更新" : "可选更新"} · {version.publishedAt ? "已发布" : "草稿"}</span></div>)}</div></TabsContent>
      <TabsContent value="roles"><div className="space-y-4">{roles.map((role) => <section key={role.id} className="rounded-xl border bg-card p-5"><div className="mb-4 flex justify-between"><div><h3 className="font-semibold">{role.name}</h3><p className="text-xs text-muted-foreground">{role.code} · {role.memberCount} 位管理员</p></div><b>{role.permissions.length} 项权限</b></div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{permissionCatalog.map((permission) => <label key={permission} className="flex items-center justify-between rounded border p-2 text-xs" title={permission}><span>{permissionLabels[permission]}</span><Switch disabled={!canWrite} checked={role.permissions.includes(permission)} onCheckedChange={() => void togglePermission(role, permission)} /></label>)}</div></section>)}</div></TabsContent>
    </Tabs>
  </div>
}
