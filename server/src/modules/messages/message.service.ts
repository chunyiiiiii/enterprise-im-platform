import { randomUUID } from "node:crypto"
import type { CursorResult, MessageDTO, MessageType, SendMessageRequest } from "../../../../shared/contracts.js"
import { prisma } from "../../db.js"
import { badRequest, conflict, forbidden, notFound } from "../../http/errors.js"
import { requireConversationMember } from "../conversations/conversation.service.js"
import { mapMessage, messageInclude } from "./message.mapper.js"

const allowedTypes = new Set<MessageType>(["text", "image", "voice", "file", "video", "card", "system", "record"])

async function auditMessageAction(userId: string, conversationId: string, action: string, messageId: string | null, before: unknown, after: unknown) {
  const conversation = await prisma.conversation.findUnique({ where: { id: conversationId }, select: { enterpriseId: true } })
  if (!conversation) return
  await prisma.auditLog.create({ data: { enterpriseId: conversation.enterpriseId, actorId: userId, action, resourceType: "message", resourceId: messageId, requestId: "messaging", beforeJson: before == null ? null : JSON.stringify(before), afterJson: after == null ? null : JSON.stringify(after) } })
}

async function requireMessage(messageId: string, userId: string) {
  const message = await prisma.message.findUnique({ where: { id: messageId }, include: messageInclude })
  if (!message) throw notFound("消息不存在")
  await requireConversationMember(message.conversationId, userId)
  return message
}

async function assertCanSend(conversationId: string, userId: string) {
  const member = await requireConversationMember(conversationId, userId)
  if (member.conversation.type === "direct") {
    const peer = await prisma.conversationMember.findFirst({ where: { conversationId, userId: { not: userId }, leftAt: null } })
    if (peer && await prisma.blacklist.findFirst({ where: { OR: [{ userId, blockedId: peer.userId }, { userId: peer.userId, blockedId: userId }] } })) throw forbidden("黑名单关系下不能发送消息")
  }
  return member
}

export async function sendMessage(userId: string, input: SendMessageRequest): Promise<MessageDTO> {
  if (!allowedTypes.has(input.type) || input.type === "system") throw badRequest("不支持的消息类型")
  if (!input.content.trim() && !input.fileId && !input.cardUserId) throw badRequest("消息内容不能为空")
  const membership = await assertCanSend(input.conversationId, userId)
  if (input.fileId) {
    const file = await prisma.fileAsset.findFirst({ where: { id: input.fileId, deletedAt: null, status: "ready", OR: [{ ownerId: userId }, { conversationId: input.conversationId }] } })
    if (!file) throw forbidden("文件不存在或无权发送")
    if (file.conversationId && file.conversationId !== input.conversationId) throw forbidden("文件不属于当前会话")
    if (!file.conversationId) await prisma.fileAsset.update({ where: { id: file.id }, data: { conversationId: input.conversationId } })
  }
  if (membership.conversation.type === "group" && input.content.includes("@所有人") && !["owner", "admin"].includes(membership.role)) throw forbidden("只有群主或管理员可以 @所有人")
  const existing = await prisma.message.findUnique({ where: { conversationId_clientMessageId: { conversationId: input.conversationId, clientMessageId: input.clientMessageId } }, include: messageInclude })
  if (existing) {
    if (existing.senderId !== userId) throw conflict("客户端消息 ID 已被占用")
    return mapMessage(existing, userId)
  }
  if (input.quotedMessageId) {
    const quoted = await prisma.message.findFirst({ where: { id: input.quotedMessageId, conversationId: input.conversationId, deletedAt: null } })
    if (!quoted) throw badRequest("引用消息不存在")
  }
  const created = await prisma.$transaction(async (transaction) => {
    const conversation = await transaction.conversation.update({ where: { id: input.conversationId }, data: { sequence: { increment: 1 }, lastMessageAt: new Date() } })
    const members = await transaction.conversationMember.findMany({ where: { conversationId: input.conversationId, leftAt: null } })
    await transaction.conversationMember.update({
      where: { conversationId_userId: { conversationId: input.conversationId, userId } },
      data: { lastReadSequence: conversation.sequence },
    })
    await transaction.conversationSetting.updateMany({ where: { conversationId: input.conversationId }, data: { hiddenAt: null } })
    return transaction.message.create({
      data: {
        clientMessageId: input.clientMessageId,
        conversationId: input.conversationId,
        senderId: userId,
        sequence: conversation.sequence,
        type: input.type,
        content: input.content,
        fileId: input.fileId,
        cardUserId: input.cardUserId,
        quotedMessageId: input.quotedMessageId,
        isReadAfterBurn: input.isReadAfterBurn ?? false,
        receipts: { create: members.map((member) => ({ userId: member.userId, deliveredAt: new Date(), readAt: member.userId === userId ? new Date() : null })) },
      },
      include: messageInclude,
    })
  })
  return mapMessage(created, userId)
}

export async function createSystemMessage(conversationId: string, actorId: string, content: string) {
  await requireConversationMember(conversationId, actorId)
  const created = await prisma.$transaction(async (transaction) => {
    const conversation = await transaction.conversation.update({ where: { id: conversationId }, data: { sequence: { increment: 1 }, lastMessageAt: new Date() } })
    const members = await transaction.conversationMember.findMany({ where: { conversationId, leftAt: null } })
    await transaction.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId: actorId } },
      data: { lastReadSequence: conversation.sequence },
    })
    return transaction.message.create({ data: { clientMessageId: `system-${randomUUID()}`, conversationId, senderId: actorId, sequence: conversation.sequence, type: "system", content, receipts: { create: members.map((member) => ({ userId: member.userId, deliveredAt: new Date(), readAt: member.userId === actorId ? new Date() : null })) } }, include: messageInclude })
  })
  return mapMessage(created, actorId)
}

export async function listMessages(conversationId: string, userId: string, cursor?: number, limit = 30): Promise<CursorResult<MessageDTO>> {
  await requireConversationMember(conversationId, userId)
  const setting = await prisma.conversationSetting.findUnique({ where: { conversationId_userId: { conversationId, userId } } })
  const messages = await prisma.message.findMany({ where: { conversationId, deletedAt: null, sequence: { gt: setting?.clearBeforeSequence ?? 0, ...(cursor ? { lt: cursor } : {}) } }, include: messageInclude, orderBy: { sequence: "desc" }, take: limit + 1 })
  const hasMore = messages.length > limit
  const page = messages.slice(0, limit)
  return { items: page.reverse().map((item) => mapMessage(item, userId)), nextCursor: hasMore ? String(page.at(-1)?.sequence ?? "") : null, hasMore }
}

export async function markMessagesRead(conversationId: string, userId: string, sequence?: number) {
  const member = await requireConversationMember(conversationId, userId)
  const bounded = Math.min(sequence ?? member.conversation.sequence, member.conversation.sequence)
  const now = new Date()
  await prisma.$transaction([
    prisma.conversationMember.update({ where: { conversationId_userId: { conversationId, userId } }, data: { lastReadSequence: { set: Math.max(member.lastReadSequence, bounded) } } }),
    prisma.messageReceipt.updateMany({ where: { userId, message: { conversationId, sequence: { lte: bounded } } }, data: { readAt: now } }),
  ])
  return { conversationId, sequence: bounded }
}

export async function editMessage(messageId: string, userId: string, content: string) {
  const before = await requireMessage(messageId, userId)
  if (before.senderId !== userId) throw forbidden("只能编辑自己发送的消息")
  if (before.type !== "text" || before.recalledAt) throw conflict("该消息不能编辑")
  const updated = await prisma.$transaction(async (transaction) => {
    await transaction.messageEdit.create({ data: { messageId, editorId: userId, previousContent: before.content, newContent: content } })
    return transaction.message.update({ where: { id: messageId }, data: { content, editedAt: new Date(), status: "edited" }, include: messageInclude })
  })
  await auditMessageAction(userId, before.conversationId, "message.edit", messageId, { content: before.content }, { content })
  return mapMessage(updated, userId)
}

export async function recallMessage(messageId: string, userId: string) {
  const before = await requireMessage(messageId, userId)
  const membership = await prisma.conversationMember.findUniqueOrThrow({ where: { conversationId_userId: { conversationId: before.conversationId, userId } } })
  const canModerate = membership.role === "owner" || membership.role === "admin"
  if (before.senderId !== userId && !canModerate) throw forbidden("无权撤回该消息")
  if (Date.now() - before.createdAt.getTime() > 180_000 && !canModerate) throw conflict("消息发送超过 3 分钟，不能撤回")
  if (before.recalledAt) return mapMessage(before, userId)
  const updated = await prisma.$transaction(async (transaction) => {
    await transaction.messageEdit.create({ data: { messageId, editorId: userId, previousContent: before.content, newContent: "该消息已撤回" } })
    return transaction.message.update({ where: { id: messageId }, data: { content: "该消息已撤回", recalledAt: new Date(), status: "recalled" }, include: messageInclude })
  })
  await auditMessageAction(userId, before.conversationId, "message.recall", messageId, { content: before.content }, { status: "recalled" })
  return mapMessage(updated, userId)
}

export async function burnMessage(messageId: string, userId: string) {
  const message = await requireMessage(messageId, userId)
  if (!message.isReadAfterBurn || message.senderId === userId) throw conflict("该消息不能执行阅后销毁")
  const receipt = await prisma.messageReceipt.update({ where: { messageId_userId: { messageId, userId } }, data: { readAt: new Date(), burnedAt: new Date() } })
  await auditMessageAction(userId, message.conversationId, "message.burn", messageId, null, { burnedAt: receipt.burnedAt })
  return { burnedAt: receipt.burnedAt!.toISOString() }
}

export async function listMessageReaders(messageId: string, userId: string) {
  const message = await requireMessage(messageId, userId)
  return message.receipts.map((receipt) => ({ userId: receipt.userId, deliveredAt: receipt.deliveredAt?.toISOString() ?? null, readAt: receipt.readAt?.toISOString() ?? null }))
}

export async function setMessageLiked(messageId: string, userId: string, liked: boolean) {
  const message = await requireMessage(messageId, userId)
  if (liked) await prisma.messageReaction.upsert({ where: { messageId_userId_reaction: { messageId, userId, reaction: "like" } }, create: { messageId, userId, reaction: "like" }, update: {} })
  else await prisma.messageReaction.deleteMany({ where: { messageId, userId, reaction: "like" } })
  await auditMessageAction(userId, message.conversationId, liked ? "message.like" : "message.unlike", messageId, null, { liked })
  return mapMessage(await prisma.message.findUniqueOrThrow({ where: { id: message.id }, include: messageInclude }), userId)
}

export async function setMessageFavorite(messageId: string, userId: string, favorite: boolean) {
  const message = await requireMessage(messageId, userId)
  if (favorite) await prisma.messageFavorite.upsert({ where: { messageId_userId: { messageId, userId } }, create: { messageId, userId }, update: {} })
  else await prisma.messageFavorite.deleteMany({ where: { messageId, userId } })
  await auditMessageAction(userId, message.conversationId, favorite ? "message.favorite" : "message.unfavorite", messageId, null, { favorite })
  return { favorite }
}

export async function listFavorites(userId: string) {
  const favorites = await prisma.messageFavorite.findMany({ where: { userId }, include: { message: { include: messageInclude } }, orderBy: { createdAt: "desc" } })
  const senderIds = [...new Set(favorites.map((favorite) => favorite.message.senderId))]
  const senders = await prisma.user.findMany({ where: { id: { in: senderIds } }, select: { id: true, name: true, avatarUrl: true } })
  const senderById = new Map(senders.map((sender) => [sender.id, sender]))
  return favorites.map((favorite) => ({ id: favorite.id, message: mapMessage(favorite.message, userId), sender: senderById.get(favorite.message.senderId) ?? null, createdAt: favorite.createdAt.toISOString() }))
}

export async function forwardMessages(userId: string, messageIds: string[], conversationIds: string[], mode: "individual" | "bundle") {
  if (!messageIds.length || messageIds.length > 100) throw badRequest("每次可转发 1 至 100 条消息")
  if (!conversationIds.length) throw badRequest("请选择目标会话")
  const originals = await prisma.message.findMany({ where: { id: { in: messageIds }, deletedAt: null }, orderBy: { sequence: "asc" } })
  if (originals.length !== new Set(messageIds).size) throw notFound("部分消息不存在")
  const senders = await prisma.user.findMany({ where: { id: { in: [...new Set(originals.map((item) => item.senderId))] } }, select: { id: true, name: true } })
  const senderNames = new Map(senders.map((sender) => [sender.id, sender.name]))
  for (const original of originals) await requireConversationMember(original.conversationId, userId)
  const results: MessageDTO[] = []
  for (const conversationId of [...new Set(conversationIds)]) {
    await requireConversationMember(conversationId, userId)
    if (mode === "bundle") {
      results.push(await sendMessage(userId, { clientMessageId: `forward-${randomUUID()}`, conversationId, type: "record", content: JSON.stringify({ title: "合并转发的聊天记录", messages: originals.map((item) => ({ id: item.id, senderId: item.senderId, senderName: senderNames.get(item.senderId), type: item.type, content: item.content, createdAt: item.createdAt.toISOString() })) }) }))
    } else {
      for (const original of originals) results.push(await sendMessage(userId, { clientMessageId: `forward-${randomUUID()}`, conversationId, type: allowedTypes.has(original.type as MessageType) && original.type !== "system" ? original.type as MessageType : "text", content: original.content, fileId: original.fileId ?? undefined, cardUserId: original.cardUserId ?? undefined }))
    }
  }
  await auditMessageAction(userId, originals[0]!.conversationId, "message.forward", null, { messageIds }, { conversationIds, mode, createdMessageIds: results.map((item) => item.id) })
  return results
}

export async function reportScreenshot(conversationId: string, userId: string, capturedAt: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } })
  const message = await createSystemMessage(conversationId, userId, `${user?.name ?? "群成员"} 于 ${capturedAt} 进行了截屏`)
  await auditMessageAction(userId, conversationId, "conversation.screenshot", message.id, null, { capturedAt })
  return message
}
