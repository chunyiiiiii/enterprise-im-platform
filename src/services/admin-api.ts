import type {
  AdminDashboardDTO,
  AuditLogDTO,
  CsvImportResultDTO,
  DepartmentDTO,
  DepartmentTreeNodeDTO,
  EntityId,
  EnterpriseDTO,
  FileAssetDTO,
  FriendRequestDTO,
  MessageDTO,
  PaginatedResult,
  PaginationQuery,
  PermissionCode,
  RoleDTO,
  OrganizationUserDTO,
  SystemSettingsDTO,
  UserAccountStatus,
  WorkspaceAppDTO,
} from "@shared/contracts"
import { httpClient, type QueryValue } from "./http"

export interface AdminGroupDTO { id: string; conversationId: string; number: string; name: string; ownerId: string; ownerName: string; memberCount: number; onlineCount: number; members: { userId: string; name: string; role: string }[]; joinPolicy: string; announcement: { content: string; isPinned: boolean } | null; createdAt: string }
export interface AdminGroupCandidateDTO { id: string; name: string; avatarUrl: string | null; detail: string }
export interface AdminMessageDTO extends MessageDTO { senderName: string; edits: { before: string; after: string; at: string }[] }
export interface AdminFileDTO extends FileAssetDTO { ownerName: string; messageReferences: number; transferCount: number }
export interface SensitiveWordDTO { id: string; word: string; replacement: string | null; severity: string; enabled: boolean; updatedAt: string }
export interface RiskEventDTO { id: string; type: string; severity: string; status: string; messageId: string | null; userId: string | null; detailJson: string; createdAt: string }
export interface AdminDashboardViewDTO extends AdminDashboardDTO { health: Record<string, string>; pendingRequests: number; openRisks: number; storageBytes: number }
export interface ReleaseVersionDTO { id: string; platform: string; version: string; buildNumber: number; downloadUrl: string | null; releaseNotes: string | null; forceUpdate: boolean; publishedAt: string | null; createdAt: string }

function asQuery(value: object): Record<string, QueryValue | QueryValue[]> {
  return value as Record<string, QueryValue | QueryValue[]>
}

const ADMIN_BASE = "/admin"

export interface OrganizationMembershipInput {
  departmentId: EntityId
  jobTitle?: string | null
  isPrimary: boolean
  isDepartmentManager?: boolean
  canBroadcast?: boolean
  canViewDepartment?: boolean
}

export interface OrganizationUserInput {
  username: string
  phone: string
  email?: string | null
  password: string
  name: string
  employeeNumber?: string | null
  jobTitle?: string | null
  region?: string | null
  signature?: string | null
  shortNumber?: string | null
  multiDeviceEnabled?: boolean
  maxDevices?: number
  memberships: OrganizationMembershipInput[]
}

export const adminApi = {
  getDashboard() {
    return httpClient.get<AdminDashboardViewDTO>(`${ADMIN_BASE}/dashboard`)
  },

  getEnterprise() {
    return httpClient.get<EnterpriseDTO>(`${ADMIN_BASE}/enterprise`)
  },

  updateEnterprise(changes: Partial<Pick<EnterpriseDTO, "name" | "logoUrl" | "status">>) {
    return httpClient.patch<EnterpriseDTO>(`${ADMIN_BASE}/enterprise`, changes)
  },

  listDepartments() {
    return httpClient.get<DepartmentTreeNodeDTO[]>(`${ADMIN_BASE}/departments`)
  },

  createDepartment(payload: { name: string; parentId?: EntityId; order?: number }) {
    return httpClient.post<DepartmentDTO>(`${ADMIN_BASE}/departments`, payload)
  },

  updateDepartment(
    departmentId: EntityId,
    changes: Partial<Pick<DepartmentDTO, "name" | "parentId" | "order">>,
  ) {
    return httpClient.patch<DepartmentDTO>(
      `${ADMIN_BASE}/departments/${departmentId}`,
      changes,
    )
  },

  deleteDepartment(departmentId: EntityId) {
    return httpClient.delete<void>(`${ADMIN_BASE}/departments/${departmentId}`)
  },

  listUsers(query: PaginationQuery & { keyword?: string; status?: UserAccountStatus } = {}) {
    return httpClient.get<PaginatedResult<OrganizationUserDTO>>(`${ADMIN_BASE}/users`, {
      query: asQuery(query),
    })
  },

  updateUserStatus(userId: EntityId, status: UserAccountStatus, reason: string) {
    return httpClient.patch<OrganizationUserDTO>(`${ADMIN_BASE}/users/${userId}/status`, {
      status,
      reason,
    })
  },

  createOrganizationUser(payload: OrganizationUserInput) {
    return httpClient.post<OrganizationUserDTO>(`${ADMIN_BASE}/users`, payload)
  },

  updateOrganizationUser(userId: EntityId, changes: Partial<Omit<OrganizationUserInput, "username">>) {
    return httpClient.patch<OrganizationUserDTO>(`${ADMIN_BASE}/users/${userId}`, changes)
  },

  deleteOrganizationUser(userId: EntityId, reason: string) {
    return httpClient.delete<{ deleted: true }>(`${ADMIN_BASE}/users/${userId}`, { body: { reason } })
  },

  importOrganizationUsers(csv: string, initialPassword = "Welcome123!") {
    return httpClient.post<CsvImportResultDTO>(`${ADMIN_BASE}/users/import`, { csv, initialPassword })
  },

  listFriendRequests(query: PaginationQuery & { status?: string } = {}) {
    return httpClient.get<PaginatedResult<FriendRequestDTO>>(
      `${ADMIN_BASE}/friend-requests`,
      { query: asQuery(query) },
    )
  },

  handleFriendRequest(requestId: EntityId, action: "accept" | "reject", reason: string) {
    return httpClient.post<FriendRequestDTO>(
      `${ADMIN_BASE}/friend-requests/${requestId}/${action}`,
      { reason },
    )
  },

  listGroups(query: PaginationQuery & { keyword?: string } = {}) {
    return httpClient.get<PaginatedResult<AdminGroupDTO>>(`${ADMIN_BASE}/groups`, {
      query: asQuery(query),
    })
  },

  dissolveGroup(groupId: EntityId, reason: string) {
    return httpClient.post<{ dissolved: true }>(`${ADMIN_BASE}/groups/${groupId}/dissolve`, { reason })
  },

  publishGroupAnnouncement(groupId: EntityId, content: string, isPinned: boolean, reason: string) {
    return httpClient.post(`${ADMIN_BASE}/groups/${groupId}/announcements`, { content, isPinned, reason })
  },
  addGroupMember(groupId: EntityId, userId: EntityId, reason: string) { return httpClient.post(`${ADMIN_BASE}/groups/${groupId}/members`, { userId, reason }) },
  listGroupMemberCandidates(groupId: EntityId) { return httpClient.get<AdminGroupCandidateDTO[]>(`${ADMIN_BASE}/groups/${groupId}/member-candidates`) },
  removeGroupMember(groupId: EntityId, userId: EntityId, reason: string) { return httpClient.delete(`${ADMIN_BASE}/groups/${groupId}/members/${userId}`, { body: { reason } }) },
  transferGroupOwner(groupId: EntityId, userId: EntityId, reason: string) { return httpClient.post(`${ADMIN_BASE}/groups/${groupId}/owner`, { userId, reason }) },

  listMessages(
    query: PaginationQuery & {
      conversationId?: EntityId
      senderId?: EntityId
      type?: string
      keyword?: string
    } = {},
  ) {
    return httpClient.get<PaginatedResult<AdminMessageDTO>>(`${ADMIN_BASE}/messages`, {
      query: asQuery(query),
    })
  },

  recallMessage(messageId: EntityId, reason: string) {
    return httpClient.post<MessageDTO>(`${ADMIN_BASE}/messages/${messageId}/recall`, { reason })
  },

  listSensitiveWords() { return httpClient.get<SensitiveWordDTO[]>(`${ADMIN_BASE}/sensitive-words`) },
  saveSensitiveWord(input: Omit<SensitiveWordDTO, "id" | "updatedAt"> & { id?: string }) { return input.id ? httpClient.put<SensitiveWordDTO>(`${ADMIN_BASE}/sensitive-words/${input.id}`, input) : httpClient.post<SensitiveWordDTO>(`${ADMIN_BASE}/sensitive-words`, input) },
  deleteSensitiveWord(id: string, reason: string) { return httpClient.delete<{ deleted: true }>(`${ADMIN_BASE}/sensitive-words/${id}`, { body: { reason } }) },
  listRisks(status?: string) { return httpClient.get<RiskEventDTO[]>(`${ADMIN_BASE}/risks`, { query: { status } }) },
  handleRisk(id: string, status: "resolved" | "ignored", reason: string) { return httpClient.post<RiskEventDTO>(`${ADMIN_BASE}/risks/${id}/handle`, { status, reason }) },

  listFiles(query: PaginationQuery & { keyword?: string; mimeType?: string } = {}) {
    return httpClient.get<PaginatedResult<AdminFileDTO>>(`${ADMIN_BASE}/files`, {
      query: asQuery(query),
    })
  },

  deleteFile(fileId: EntityId, reason: string) {
    return httpClient.delete<void>(`${ADMIN_BASE}/files/${fileId}`, { body: { reason } })
  },

  accessFile(fileId: EntityId, action: "preview" | "download") {
    return httpClient.post<{ url: string; expiresInSeconds: number }>(`${ADMIN_BASE}/files/${fileId}/access`, { action })
  },

  listWorkspaceApps() {
    return httpClient.get<WorkspaceAppDTO[]>(`${ADMIN_BASE}/workspace-apps`)
  },

  saveWorkspaceApp(app: Omit<WorkspaceAppDTO, "id"> & { id?: EntityId }) {
    return app.id
      ? httpClient.put<WorkspaceAppDTO>(`${ADMIN_BASE}/workspace-apps/${app.id}`, app)
      : httpClient.post<WorkspaceAppDTO>(`${ADMIN_BASE}/workspace-apps`, app)
  },

  getSystemSettings() {
    return httpClient.get<SystemSettingsDTO>(`${ADMIN_BASE}/system-settings`)
  },

  updateSystemSettings(changes: Partial<SystemSettingsDTO>) {
    return httpClient.patch<SystemSettingsDTO>(`${ADMIN_BASE}/system-settings`, changes)
  },

  listRoles() {
    return httpClient.get<RoleDTO[]>(`${ADMIN_BASE}/roles`)
  },

  updateRolePermissions(roleId: EntityId, permissions: PermissionCode[]) {
    return httpClient.put<RoleDTO>(`${ADMIN_BASE}/roles/${roleId}/permissions`, { permissions })
  },
  listVersions() { return httpClient.get<ReleaseVersionDTO[]>(`${ADMIN_BASE}/versions`) },
  saveVersion(input: { platform: string; version: string; buildNumber: number; downloadUrl?: string | null; releaseNotes?: string | null; forceUpdate: boolean; published: boolean }) { return httpClient.post<ReleaseVersionDTO>(`${ADMIN_BASE}/versions`, input) },

  listAuditLogs(query: PaginationQuery & { actorId?: EntityId; actor?: string; action?: string } = {}) {
    return httpClient.get<PaginatedResult<AuditLogDTO>>(`${ADMIN_BASE}/audit-logs`, {
      query: asQuery(query),
    })
  },
}
