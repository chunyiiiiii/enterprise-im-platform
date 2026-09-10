export type EntityId = string
export type DateTimeString = string

export interface RequestMeta {
  requestId: string
}

export interface ApiSuccess<T> {
  data: T
  meta?: RequestMeta
}

export interface ApiErrorPayload {
  code: string
  message: string
  requestId: string
  details: unknown | null
}

export interface ApiErrorResponse {
  error: ApiErrorPayload
}

export interface PaginationQuery {
  page?: number
  pageSize?: number
}

export interface CursorQuery {
  cursor?: string
  limit?: number
}

export interface PageInfo {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface PaginatedResult<T> {
  items: T[]
  pageInfo: PageInfo
}

export interface CursorResult<T> {
  items: T[]
  nextCursor: string | null
  hasMore: boolean
}

export type UserPresence = "online" | "offline" | "busy" | "away"
export type UserAccountStatus = "active" | "disabled" | "locked"

export interface UserDTO {
  id: EntityId
  enterpriseId: EntityId
  departmentIds: EntityId[]
  name: string
  avatarUrl: string | null
  phone: string | null
  email: string | null
  employeeNumber: string | null
  jobTitle: string | null
  region: string | null
  shortNumber: string | null
  signature: string | null
  presence: UserPresence
  accountStatus: UserAccountStatus
  isOfficial: boolean
  isRobot: boolean
  deviceCount: number
  multiDeviceEnabled: boolean
  maxDevices: number
  createdAt: DateTimeString
  updatedAt: DateTimeString
}

export interface AuthTokenPairDTO {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

export interface LoginResponseDTO {
  user: UserDTO
  tokens: AuthTokenPairDTO
  permissions: PermissionCode[]
  roles: RoleCode[]
  isFirstLogin: boolean
}

export interface CurrentSessionDTO {
  user: UserDTO
  permissions: PermissionCode[]
  roles: RoleCode[]
}

export interface PasswordLoginRequest {
  account: string
  password: string
}

export interface SmsLoginRequest {
  phone: string
  verificationCode: string
}

export interface VerificationCodeRequest {
  phone: string
  purpose: "login" | "bind_phone" | "reset_password"
}

export interface VerificationCodeResponse {
  expiresIn: number
  retryAfter: number
  debugCode?: string
}

export interface AuthCapabilityDTO {
  enabled: boolean
  configured: boolean
  message: string
}

export interface AuthCapabilitiesDTO {
  password: AuthCapabilityDTO
  verificationCode: AuthCapabilityDTO
  sso: AuthCapabilityDTO
  webAuthn: AuthCapabilityDTO
}

export interface EnterpriseDTO {
  id: EntityId
  code: string
  name: string
  logoUrl: string | null
  status: "active" | "disabled"
  memberCount: number
  createdAt: DateTimeString
}

export interface DepartmentDTO {
  id: EntityId
  enterpriseId: EntityId
  parentId: EntityId | null
  name: string
  order: number
  memberCount: number
  path: Array<{ id: EntityId; name: string }>
  createdAt: DateTimeString
  updatedAt: DateTimeString
}

export interface DepartmentTreeNodeDTO extends DepartmentDTO {
  children: DepartmentTreeNodeDTO[]
}

export interface OrganizationMemberDTO {
  user: UserDTO
  departmentId: EntityId
  jobTitle: string | null
  isPrimary: boolean
  isDepartmentManager: boolean
  canBroadcast: boolean
  canViewDepartment: boolean
  deviceCount: number
  joinedAt: DateTimeString
}

export interface OrganizationMembershipDTO {
  departmentId: EntityId
  departmentName: string
  jobTitle: string | null
  isPrimary: boolean
  isDepartmentManager: boolean
  canBroadcast: boolean
  canViewDepartment: boolean
  joinedAt: DateTimeString
}

export interface OrganizationUserDTO {
  user: UserDTO
  memberships: OrganizationMembershipDTO[]
}

export interface OrganizationSearchDTO {
  departments: DepartmentDTO[]
  members: OrganizationUserDTO[]
}

export interface CsvImportFailureDTO {
  row: number
  message: string
}

export interface CsvImportResultDTO {
  created: OrganizationUserDTO[]
  failures: CsvImportFailureDTO[]
}

export type ContactRelationStatus = "none" | "pending" | "friend" | "blocked"

export interface ContactDTO {
  id: EntityId
  ownerId: EntityId
  contactUser: UserDTO
  alias: string | null
  tags: string[]
  isFavorite: boolean
  isSpecialAttention: boolean
  relationStatus: ContactRelationStatus
  createdAt: DateTimeString
  updatedAt: DateTimeString
}

export type FriendRequestStatus = "pending" | "accepted" | "rejected" | "cancelled"

export interface FriendRequestDTO {
  id: EntityId
  sender: UserDTO
  receiver: UserDTO
  message: string | null
  source: string | null
  status: FriendRequestStatus
  handledAt: DateTimeString | null
  createdAt: DateTimeString
}

export interface ContactSearchResultDTO {
  user: UserDTO
  relationStatus: ContactRelationStatus
}

export interface ContactRelationDTO {
  relationStatus: ContactRelationStatus
  alias: string | null
  tags: string[]
  isFavorite: boolean
  isSpecialAttention: boolean
}

export interface ShareContactDTO {
  user: UserDTO
  qrPayload: string
  sharedBy: EntityId
}

export interface ContactPolicyDTO {
  allowDepartmentFriendship: boolean
  autoAcceptSameDepartment: boolean
  dailyRequestLimit: number
  updatedAt: DateTimeString
}

export interface ContactCsvImportResultDTO {
  created: EntityId[]
  failures: CsvImportFailureDTO[]
}

export type ConversationType = "direct" | "group"

export interface ConversationMemberDTO {
  userId: EntityId
  displayName: string
  role: "owner" | "admin" | "member"
  joinedAt: DateTimeString
  lastReadSequence: number
}

export interface ConversationDTO {
  id: EntityId
  type: ConversationType
  title: string
  avatarUrl: string | null
  members: ConversationMemberDTO[]
  lastMessage: MessageDTO | null
  unreadCount: number
  isPinned: boolean
  isMuted: boolean
  draft: string | null
  isSavedToContacts: boolean
  updatedAt: DateTimeString
}

export interface ConversationSettingsInput {
  isPinned?: boolean
  isMuted?: boolean
  isSavedToContacts?: boolean
  draft?: string | null
}

export interface ConversationSummaryDTO {
  items: ConversationDTO[]
  totalUnread: number
}

export type MessageType =
  | "text"
  | "image"
  | "voice"
  | "file"
  | "video"
  | "card"
  | "system"
  | "record"

export type MessageStatus = "sent" | "edited" | "recalled" | "blocked"

export interface MessageAttachmentDTO {
  fileId: EntityId
  name: string
  mimeType: string
  size: number
  downloadUrl: string
  previewUrl: string | null
  thumbnailUrl: string | null
  durationSeconds: number | null
}

export interface MessageDTO {
  id: EntityId
  clientMessageId: string
  conversationId: EntityId
  senderId: EntityId
  sequence: number
  type: MessageType
  content: string
  attachment: MessageAttachmentDTO | null
  cardUserId: EntityId | null
  quotedMessageId: EntityId | null
  status: MessageStatus
  isReadAfterBurn: boolean
  readBy: EntityId[]
  likedBy: EntityId[]
  createdAt: DateTimeString
  editedAt: DateTimeString | null
  recalledAt: DateTimeString | null
}

export interface MessageFavoriteDTO {
  id: EntityId
  message: MessageDTO
  sender: Pick<UserDTO, "id" | "name" | "avatarUrl"> | null
  createdAt: DateTimeString
}

export interface SendMessageRequest {
  clientMessageId: string
  conversationId: EntityId
  type: MessageType
  content: string
  fileId?: EntityId
  cardUserId?: EntityId
  quotedMessageId?: EntityId
  isReadAfterBurn?: boolean
}

export interface GroupMemberDTO {
  user: UserDTO
  role: "owner" | "admin" | "member"
  alias: string | null
  joinedAt: DateTimeString
  invitedBy: EntityId | null
}

export interface GroupAnnouncementDTO {
  id: EntityId
  groupId: EntityId
  authorId: EntityId
  content: string
  isPinned: boolean
  createdAt: DateTimeString
  updatedAt: DateTimeString
}

export interface GroupDTO {
  id: EntityId
  conversationId: EntityId
  number: string
  name: string
  avatarUrl: string | null
  ownerId: EntityId
  members: GroupMemberDTO[]
  announcement: GroupAnnouncementDTO | null
  joinPolicy: "invite" | "approval" | "open"
  showMemberAliases: boolean
  qrPayload: string
  isSavedToContacts: boolean
  createdAt: DateTimeString
  updatedAt: DateTimeString
}

export type FileAssetStatus = "uploading" | "ready" | "failed" | "deleted"

export interface FileAssetDTO {
  id: EntityId
  ownerId: EntityId
  conversationId: EntityId | null
  name: string
  mimeType: string
  extension: string
  size: number
  sha256: string
  status: FileAssetStatus
  downloadUrl: string | null
  previewUrl: string | null
  createdAt: DateTimeString
}

export interface UploadSessionDTO {
  id: EntityId
  fileName: string
  fileSize: number
  chunkSize: number
  uploadedChunks: number[]
  expiresAt: DateTimeString
}

export interface NotificationSettingsDTO {
  receiveMessageNotifications: boolean
  receiveCallInvitations: boolean
  showMessagePreview: boolean
  soundEnabled: boolean
  vibrationEnabled: boolean
  desktopNotificationsEnabled: boolean
  mentionNotificationsEnabled: boolean
  draftReminderEnabled: boolean
  doNotDisturbEnabled: boolean
  doNotDisturbAllDay: boolean
  doNotDisturbStart: string
  doNotDisturbEnd: string
}

export interface GeneralSettingsDTO {
  language: "zh-CN" | "en-US"
  theme: "light" | "dark" | "system"
  fontScale: "small" | "medium" | "large"
  enterToSend: boolean
  autoDownloadFiles: boolean
  launchOnStartup: boolean
  chatBackground: string | null
}

export interface UserSettingsDTO {
  notification: NotificationSettingsDTO
  general: GeneralSettingsDTO
  updatedAt: DateTimeString
}

export interface WorkbenchAppDTO {
  id: EntityId
  name: string
  iconUrl: string | null
  url: string
  order: number
  config: Record<string, unknown>
}

export interface SearchResultDTO {
  users: UserDTO[]
  departments: DepartmentDTO[]
  conversations: ConversationDTO[]
  messages: MessageDTO[]
  files: FileAssetDTO[]
}

export const ROLE_CODES = [
  "SUPER_ADMIN",
  "OPERATION_ADMIN",
  "SECURITY_AUDITOR",
  "READONLY_OPERATOR",
] as const

export type RoleCode = (typeof ROLE_CODES)[number]
export type PermissionCode = `${string}:${string}`

export interface AdminUserDTO {
  id: EntityId
  user: UserDTO
  roles: RoleCode[]
  permissions: PermissionCode[]
  lastLoginAt: DateTimeString | null
}

export interface RoleDTO {
  id: EntityId
  code: RoleCode
  name: string
  permissions: PermissionCode[]
  memberCount: number
}

export interface DashboardMetricDTO {
  key: "users" | "activeUsers" | "conversations" | "groups" | "messages" | "files"
  label: string
  value: number
  changePercent: number
}

export interface DashboardTrendPointDTO {
  date: string
  activeUsers: number
  messages: number
  newUsers: number
  newGroups: number
}

export interface AdminDashboardDTO {
  metrics: DashboardMetricDTO[]
  trends: DashboardTrendPointDTO[]
  messageTypeCounts: Partial<Record<MessageType, number>>
}

export interface AuditLogDTO {
  id: EntityId
  actorId: EntityId
  actorName: string
  action: string
  resourceType: string
  resourceId: EntityId | null
  reason: string | null
  requestId: string
  before: unknown | null
  after: unknown | null
  result: "success" | "failure"
  createdAt: DateTimeString
}

export interface WorkspaceAppDTO {
  id: EntityId
  name: string
  iconUrl: string | null
  url: string
  enabled: boolean
  order: number
  visibleDepartmentIds: EntityId[]
  visibleRoleCodes: RoleCode[]
  visibleUserIds: EntityId[]
}

export interface SystemSettingsDTO {
  enterpriseName: string
  allowUserCreateGroup: boolean
  maxGroupsPerUser: number
  maxGroupMembers: number
  maxFileSize: number
  allowedFileExtensions: string[]
  blockedFileExtensions: string[]
  sensitiveWords: string[]
  userAgreement: string
  privacyPolicy: string
  updatedAt: DateTimeString
}
