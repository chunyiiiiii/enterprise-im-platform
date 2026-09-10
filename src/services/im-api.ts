import type {
  ContactDTO,
  ConversationDTO,
  CursorQuery,
  CursorResult,
  DepartmentDTO,
  EntityId,
  FileAssetDTO,
  FriendRequestDTO,
  GroupDTO,
  MessageDTO,
  OrganizationMemberDTO,
  PaginatedResult,
  PaginationQuery,
  SearchResultDTO,
  SendMessageRequest,
  UploadSessionDTO,
  UserDTO,
  UserSettingsDTO,
} from "@shared/contracts"
import { httpClient, type QueryValue } from "./http"

function asQuery(value: object): Record<string, QueryValue | QueryValue[]> {
  return value as Record<string, QueryValue | QueryValue[]>
}

export const imApi = {
  listDepartments() {
    return httpClient.get<DepartmentDTO[]>("/organization/departments")
  },

  listDepartmentMembers(departmentId: EntityId, query: PaginationQuery = {}) {
    return httpClient.get<PaginatedResult<OrganizationMemberDTO>>(
      `/organization/departments/${departmentId}/members`,
      { query: asQuery(query) },
    )
  },

  getUser(userId: EntityId) {
    return httpClient.get<UserDTO>(`/users/${userId}`)
  },

  listContacts(query: PaginationQuery & { keyword?: string } = {}) {
    return httpClient.get<PaginatedResult<ContactDTO>>("/contacts", { query: asQuery(query) })
  },

  createFriendRequest(userId: EntityId, message?: string) {
    return httpClient.post<FriendRequestDTO>("/friend-requests", { userId, message })
  },

  listFriendRequests(query: PaginationQuery & { status?: string } = {}) {
    return httpClient.get<PaginatedResult<FriendRequestDTO>>("/friend-requests", {
      query: asQuery(query),
    })
  },

  handleFriendRequest(requestId: EntityId, action: "accept" | "reject", alias?: string) {
    return httpClient.post<FriendRequestDTO>(`/friend-requests/${requestId}/${action}`, { alias })
  },

  listConversations(query: CursorQuery = {}) {
    return httpClient.get<CursorResult<ConversationDTO>>("/conversations", {
      query: asQuery(query),
    })
  },

  createDirectConversation(userId: EntityId) {
    return httpClient.post<ConversationDTO>("/conversations/direct", { userId })
  },

  listMessages(conversationId: EntityId, query: CursorQuery = {}) {
    return httpClient.get<CursorResult<MessageDTO>>(
      `/conversations/${conversationId}/messages`,
      { query: asQuery(query) },
    )
  },

  sendMessage(payload: SendMessageRequest) {
    return httpClient.post<MessageDTO>(
      `/conversations/${payload.conversationId}/messages`,
      payload,
    )
  },

  createGroup(name: string, memberIds: EntityId[]) {
    return httpClient.post<GroupDTO>("/groups", { name, memberIds })
  },

  getGroup(groupId: EntityId) {
    return httpClient.get<GroupDTO>(`/groups/${groupId}`)
  },

  updateGroup(groupId: EntityId, changes: Partial<Pick<GroupDTO, "name" | "joinPolicy" | "showMemberAliases">>) {
    return httpClient.patch<GroupDTO>(`/groups/${groupId}`, changes)
  },

  createUploadSession(file: Pick<File, "name" | "size" | "type">) {
    return httpClient.post<UploadSessionDTO>("/files/uploads", {
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
    })
  },

  uploadFileChunk(uploadId: EntityId, chunkIndex: number, chunk: Blob) {
    const body = new FormData()
    body.append("chunk", chunk)
    body.append("chunkIndex", String(chunkIndex))
    return httpClient.post<UploadSessionDTO>(`/files/uploads/${uploadId}/chunks`, body)
  },

  completeUpload(uploadId: EntityId) {
    return httpClient.post<FileAssetDTO>(`/files/uploads/${uploadId}/complete`)
  },

  listFiles(query: PaginationQuery & { type?: string; keyword?: string } = {}) {
    return httpClient.get<PaginatedResult<FileAssetDTO>>("/files", { query: asQuery(query) })
  },

  search(keyword: string, conversationId?: EntityId) {
    return httpClient.get<SearchResultDTO>("/search", {
      query: { keyword, conversationId },
    })
  },

  getSettings() {
    return httpClient.get<UserSettingsDTO>("/settings")
  },

  updateSettings(changes: Partial<UserSettingsDTO>) {
    return httpClient.patch<UserSettingsDTO>("/settings", changes)
  },
}
