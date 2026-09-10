import type { ContactCsvImportResultDTO, ContactDTO, ContactPolicyDTO, ContactRelationDTO, ContactSearchResultDTO, EntityId, FriendRequestDTO, PaginatedResult, ShareContactDTO } from "@shared/contracts"
import { httpClient, type QueryValue } from "./http"
const query = (value: object) => value as Record<string, QueryValue | QueryValue[]>

export const contactApi = {
  listContacts(keyword = "") { return httpClient.get<PaginatedResult<ContactDTO>>("/contacts", { query: { page: 1, pageSize: 100, keyword } }) },
  searchUsers(keyword: string) { return httpClient.get<ContactSearchResultDTO[]>("/contacts/search", { query: { keyword } }) },
  listRequests(status?: string) { return httpClient.get<PaginatedResult<FriendRequestDTO>>("/friend-requests", { query: query({ page: 1, pageSize: 100, status }) }) },
  createRequest(userId: EntityId, message?: string) { return httpClient.post<FriendRequestDTO>("/friend-requests", { userId, message, source: "search" }) },
  handleRequest(id: EntityId, action: "accept" | "reject", alias?: string) { return httpClient.post<FriendRequestDTO>(`/friend-requests/${id}/${action}`, { alias }) },
  deleteRequest(id: EntityId) { return httpClient.delete<{ deleted: true }>(`/friend-requests/${id}`) },
  getRelation(userId: EntityId) { return httpClient.get<ContactRelationDTO>(`/contacts/${userId}/relation`) },
  updateContact(userId: EntityId, input: { alias?: string | null; tags?: string[]; isFavorite?: boolean }) { return httpClient.patch<{ updated: true }>(`/contacts/${userId}`, input) },
  deleteContact(userId: EntityId) { return httpClient.delete<{ deleted: true }>(`/contacts/${userId}`) },
  setBlacklist(userId: EntityId, enabled: boolean, reason?: string) { return httpClient.put<{ blocked: boolean }>(`/contacts/${userId}/blacklist`, { enabled, reason }) },
  setFollow(userId: EntityId, enabled: boolean) { return httpClient.put<{ followed: boolean }>(`/contacts/${userId}/follow`, { enabled }) },
  getShare(userId: EntityId) { return httpClient.get<ShareContactDTO>(`/contacts/${userId}/share`) },
  importCsv(csv: string) { return httpClient.post<ContactCsvImportResultDTO>("/contacts/import", { csv }) },
}

export const adminContactApi = {
  listRequests(status?: string) { return httpClient.get<PaginatedResult<FriendRequestDTO>>("/admin/friend-requests", { query: query({ page: 1, pageSize: 100, status }) }) },
  handleRequest(id: string, action: "accept" | "reject", reason: string) { return httpClient.post<FriendRequestDTO>(`/admin/friend-requests/${id}/${action}`, { reason }) },
  getPolicy() { return httpClient.get<ContactPolicyDTO>("/admin/contact-policy") },
  updatePolicy(input: Partial<Omit<ContactPolicyDTO, "updatedAt">>) { return httpClient.patch<ContactPolicyDTO>("/admin/contact-policy", input) },
  repair(firstUserId: string, secondUserId: string, reason: string) { return httpClient.post<{ repaired: true }>("/admin/contact-relations/repair", { firstUserId, secondUserId, reason }) },
}
