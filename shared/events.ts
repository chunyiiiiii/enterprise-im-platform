import type {
  ApiErrorPayload,
  ConversationDTO,
  CursorResult,
  EntityId,
  MessageDTO,
  SendMessageRequest,
  UserPresence,
} from "./contracts.js"

export type SocketAck<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: ApiErrorPayload }

export interface ClientToServerEvents {
  "conversation.sync": (
    payload: { cursor?: string },
    acknowledge: (result: SocketAck<CursorResult<ConversationDTO>>) => void,
  ) => void
  "message.send": (
    payload: SendMessageRequest,
    acknowledge: (result: SocketAck<MessageDTO>) => void,
  ) => void
  "message.edit": (
    payload: { messageId: EntityId; content: string },
    acknowledge: (result: SocketAck<MessageDTO>) => void,
  ) => void
  "message.recall": (
    payload: { messageId: EntityId },
    acknowledge: (result: SocketAck<MessageDTO>) => void,
  ) => void
  "message.read": (
    payload: { conversationId: EntityId; sequence: number },
    acknowledge: (result: SocketAck) => void,
  ) => void
  "message.like": (
    payload: { messageId: EntityId; liked: boolean },
    acknowledge: (result: SocketAck<MessageDTO>) => void,
  ) => void
  "typing.set": (payload: { conversationId: EntityId; isTyping: boolean }) => void
  "presence.set": (payload: { presence: Exclude<UserPresence, "offline"> }) => void
  "screenshot.report": (
    payload: { conversationId: EntityId; capturedAt: string },
    acknowledge: (result: SocketAck<MessageDTO>) => void,
  ) => void
}

export interface ServerToClientEvents {
  "message.ack": (payload: { clientMessageId: string; message: MessageDTO }) => void
  "message.created": (message: MessageDTO) => void
  "message.updated": (message: MessageDTO) => void
  "message.recalled": (message: MessageDTO) => void
  "message.read": (payload: {
    conversationId: EntityId
    userId: EntityId
    sequence: number
  }) => void
  "typing.updated": (payload: {
    conversationId: EntityId
    userId: EntityId
    isTyping: boolean
    expiresAt: string
  }) => void
  "presence.updated": (payload: { userId: EntityId; presence: UserPresence }) => void
  "conversation.updated": (conversation: ConversationDTO) => void
  "sync.required": (payload: { reason: "reconnected" | "server_reset" | "admin_update" }) => void
  "session.kicked": (payload: { reason: string }) => void
  "system.notification": (payload: {
    id: EntityId
    level: "info" | "warning" | "error"
    title: string
    content: string
    createdAt: string
  }) => void
}
