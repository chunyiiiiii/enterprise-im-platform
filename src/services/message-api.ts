import type { CursorResult, MessageDTO, MessageFavoriteDTO, SendMessageRequest } from "@shared/contracts"
import { httpClient } from "./http"

export const messageApi = {
  list: (conversationId: string, cursor?: string, limit = 30) => httpClient.get<CursorResult<MessageDTO>>(`/conversations/${conversationId}/messages`, { query: { cursor, limit } }),
  send: (input: SendMessageRequest) => httpClient.post<MessageDTO>("/messages", input),
  edit: (messageId: string, content: string) => httpClient.patch<MessageDTO>(`/messages/${messageId}`, { content }),
  recall: (messageId: string) => httpClient.post<MessageDTO>(`/messages/${messageId}/recall`),
  like: (messageId: string, liked: boolean) => httpClient.put<MessageDTO>(`/messages/${messageId}/like`, { liked }),
  favorite: (messageId: string, favorite: boolean) => httpClient.put<{ favorite: boolean }>(`/messages/${messageId}/favorite`, { favorite }),
  favorites: () => httpClient.get<MessageFavoriteDTO[]>("/message-favorites"),
  forward: (messageIds: string[], conversationIds: string[], mode: "individual" | "bundle") => httpClient.post<MessageDTO[]>("/messages/forward", { messageIds, conversationIds, mode }),
  reportScreenshot: (conversationId: string) => httpClient.post<MessageDTO>(`/conversations/${conversationId}/screenshot`, { capturedAt: new Date().toISOString() }),
  burn: (messageId: string) => httpClient.post<{ burnedAt: string }>(`/messages/${messageId}/burn`),
  readers: (messageId: string) => httpClient.get<Array<{ userId: string; deliveredAt: string | null; readAt: string | null }>>(`/messages/${messageId}/readers`),
}
