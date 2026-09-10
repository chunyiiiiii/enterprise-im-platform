import type { GroupDTO, GroupAnnouncementDTO } from "@shared/contracts"
import { httpClient } from "./http"

export const groupApi = {
  list: (savedOnly = false) => httpClient.get<GroupDTO[]>("/groups", { query: { saved: savedOnly } }),
  get: (groupId: string) => httpClient.get<GroupDTO>(`/groups/${groupId}`),
  create: (input: { name: string; memberIds: string[]; avatarUrl?: string; joinPolicy?: "invite" | "approval" | "open" }) => httpClient.post<GroupDTO>("/groups", input),
  update: (groupId: string, input: { name?: string; avatarUrl?: string | null; joinPolicy?: "invite" | "approval" | "open"; showMemberAliases?: boolean }) => httpClient.patch<GroupDTO>(`/groups/${groupId}`, input),
  addMembers: (groupId: string, memberIds: string[]) => httpClient.post<GroupDTO>(`/groups/${groupId}/members`, { memberIds }),
  removeMember: (groupId: string, userId: string) => httpClient.delete<{ removed: true }>(`/groups/${groupId}/members/${userId}`),
  updateMember: (groupId: string, userId: string, input: { role?: "admin" | "member"; alias?: string | null; mutedUntil?: string | null }) => httpClient.patch<GroupDTO>(`/groups/${groupId}/members/${userId}`, input),
  leave: (groupId: string) => httpClient.post<{ left: true }>(`/groups/${groupId}/leave`),
  transfer: (groupId: string, userId: string) => httpClient.post<GroupDTO>(`/groups/${groupId}/transfer`, { userId }),
  dissolve: (groupId: string) => httpClient.delete<{ dissolved: true }>(`/groups/${groupId}`),
  publishAnnouncement: (groupId: string, content: string, isPinned: boolean) => httpClient.post<GroupAnnouncementDTO>(`/groups/${groupId}/announcements`, { content, isPinned }),
  save: (groupId: string, saved: boolean) => httpClient.put<{ saved: boolean }>(`/groups/${groupId}/saved`, { saved }),
  complain: (groupId: string, reason: string, detail?: string) => httpClient.post<{ id: string; status: string }>(`/groups/${groupId}/complaints`, { reason, detail }),
  searchMessages: (groupId: string, keyword: string) => httpClient.get<Array<{ id: string; sequence: number; content: string }>>(`/groups/${groupId}/messages/search`, { query: { keyword } }),
}
