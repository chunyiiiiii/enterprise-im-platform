import type { ConversationDTO, ConversationSettingsInput, ConversationSummaryDTO } from "@shared/contracts"
import { httpClient } from "./http"

export const conversationApi = {
  list: () => httpClient.get<ConversationSummaryDTO>("/conversations"),
  get: (conversationId: string) => httpClient.get<ConversationDTO>(`/conversations/${conversationId}`),
  createDirect: (userId: string) => httpClient.post<ConversationDTO>("/conversations/direct", { userId }),
  updateSettings: (conversationId: string, input: ConversationSettingsInput) => httpClient.patch<ConversationDTO>(`/conversations/${conversationId}/settings`, input),
  remove: (conversationId: string) => httpClient.delete<{ deleted: true }>(`/conversations/${conversationId}`),
  clear: (conversationId: string) => httpClient.post<{ clearedBeforeSequence: number }>(`/conversations/${conversationId}/clear`),
  markRead: (conversationId: string, sequence?: number) => httpClient.post<{ conversationId: string; sequence: number }>(`/conversations/${conversationId}/read`, { sequence }),
}
