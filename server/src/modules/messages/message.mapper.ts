import type { Prisma } from "../../../generated/prisma/client.js"
import type { MessageDTO, MessageStatus, MessageType } from "../../../../shared/contracts.js"

export const messageInclude = {
  receipts: true,
  reactions: true,
  file: true,
} satisfies Prisma.MessageInclude

export type MessageRecord = Prisma.MessageGetPayload<{ include: typeof messageInclude }>

const messageTypes = new Set(["text", "image", "voice", "file", "video", "card", "system", "record"])

export function mapMessage(message: MessageRecord, viewerId?: string): MessageDTO {
  const viewerReceipt = viewerId ? message.receipts.find((receipt) => receipt.userId === viewerId) : undefined
  const burned = message.isReadAfterBurn && Boolean(viewerReceipt?.burnedAt) && message.senderId !== viewerId
  return {
    id: message.id,
    clientMessageId: message.clientMessageId,
    conversationId: message.conversationId,
    senderId: message.senderId,
    sequence: message.sequence,
    type: (messageTypes.has(message.type) ? message.type : "text") as MessageType,
    content: burned ? "该消息已销毁" : message.content,
    attachment: message.file ? { fileId: message.file.id, name: message.file.name, mimeType: message.file.mimeType, size: message.file.size, downloadUrl: `/files/${message.file.id}/download`, previewUrl: message.file.mimeType.startsWith("image/") || message.file.mimeType.startsWith("audio/") || message.file.mimeType.startsWith("video/") || message.file.mimeType === "application/pdf" ? `/files/${message.file.id}/preview` : null, thumbnailUrl: null, durationSeconds: null } : null,
    cardUserId: message.cardUserId,
    quotedMessageId: message.quotedMessageId,
    status: (message.status === "edited" || message.status === "recalled" || message.status === "blocked" ? message.status : "sent") as MessageStatus,
    isReadAfterBurn: message.isReadAfterBurn,
    readBy: message.receipts.filter((receipt) => receipt.readAt).map((receipt) => receipt.userId),
    likedBy: message.reactions.filter((reaction) => reaction.reaction === "like").map((reaction) => reaction.userId),
    createdAt: message.createdAt.toISOString(),
    editedAt: message.editedAt?.toISOString() ?? null,
    recalledAt: message.recalledAt?.toISOString() ?? null,
  }
}
