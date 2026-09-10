import type { Prisma } from "../../../generated/prisma/client.js"
import type { ConversationDTO, ConversationSettingsInput, ConversationSummaryDTO } from "../../../../shared/contracts.js"
import { prisma } from "../../db.js"
import { badRequest, forbidden, notFound } from "../../http/errors.js"
import { mapMessage, messageInclude } from "../messages/message.mapper.js"

const conversationInclude = {
  members: { include: { user: { select: { id: true, name: true } } }, orderBy: { joinedAt: "asc" } },
  settings: true,
  messages: { where: { deletedAt: null }, include: messageInclude, orderBy: { sequence: "desc" }, take: 1 },
} satisfies Prisma.ConversationInclude

type ConversationRecord = Prisma.ConversationGetPayload<{ include: typeof conversationInclude }>

export async function requireConversationMember(conversationId: string, userId: string) {
  const member = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    include: { conversation: true },
  })
  if (!member || member.leftAt || member.conversation.deletedAt) throw forbidden("你不是该会话的有效成员")
  return member
}

function mapConversation(conversation: ConversationRecord, userId: string, actualUnreadCount?: number): ConversationDTO {
  const ownSetting = conversation.settings.find((setting) => setting.userId === userId)
  const ownMember = conversation.members.find((member) => member.userId === userId)
  const peer = conversation.members.find((member) => member.userId !== userId)
  const lastMessage = conversation.messages[0]
  const unreadCount = actualUnreadCount ?? Math.max(0, conversation.sequence - (ownMember?.lastReadSequence ?? 0))
  return {
    id: conversation.id,
    type: conversation.type === "group" ? "group" : "direct",
    title: conversation.title ?? peer?.user.name ?? "未命名会话",
    avatarUrl: conversation.avatarUrl,
    members: conversation.members.filter((member) => !member.leftAt).map((member) => ({
      userId: member.userId,
      displayName: member.user.name,
      role: member.role === "owner" || member.role === "admin" ? member.role : "member",
      joinedAt: member.joinedAt.toISOString(),
      lastReadSequence: member.lastReadSequence,
    })),
    lastMessage: lastMessage && lastMessage.sequence > (ownSetting?.clearBeforeSequence ?? 0) ? mapMessage(lastMessage, userId) : null,
    unreadCount,
    isPinned: ownSetting?.isPinned ?? false,
    isMuted: ownSetting?.isMuted ?? false,
    draft: ownSetting?.draft ?? null,
    isSavedToContacts: ownSetting?.isSavedToContacts ?? false,
    updatedAt: (conversation.lastMessageAt ?? conversation.updatedAt).toISOString(),
  }
}

export async function createDirectConversation(userId: string, enterpriseId: string, targetUserId: string) {
  if (userId === targetUserId) throw badRequest("不能与自己创建单聊")
  const target = await prisma.user.findFirst({ where: { id: targetUserId, enterpriseId, deletedAt: null, status: "active" } })
  if (!target) throw notFound("目标用户不存在")
  const blocked = await prisma.blacklist.findFirst({ where: { OR: [{ userId, blockedId: targetUserId }, { userId: targetUserId, blockedId: userId }] } })
  if (blocked) throw forbidden("双方存在黑名单关系，无法创建会话")
  const candidates = await prisma.conversation.findMany({
    where: { enterpriseId, type: "direct", deletedAt: null, AND: [{ members: { some: { userId, leftAt: null } } }, { members: { some: { userId: targetUserId, leftAt: null } } }] },
    include: conversationInclude,
  })
  const existing = candidates.find((item) => item.members.filter((member) => !member.leftAt).length === 2)
  if (existing) {
    await prisma.conversationSetting.upsert({ where: { conversationId_userId: { conversationId: existing.id, userId } }, create: { conversationId: existing.id, userId }, update: { hiddenAt: null } })
    return mapConversation(existing, userId)
  }
  const created = await prisma.conversation.create({
    data: { enterpriseId, type: "direct", members: { create: [{ userId }, { userId: targetUserId }] }, settings: { create: [{ userId }, { userId: targetUserId }] } },
    include: conversationInclude,
  })
  return mapConversation(created, userId)
}

export async function listConversations(userId: string): Promise<ConversationSummaryDTO> {
  const conversations = await prisma.conversation.findMany({
    where: { deletedAt: null, members: { some: { userId, leftAt: null } }, NOT: { settings: { some: { userId, hiddenAt: { not: null } } } } },
    include: conversationInclude,
    orderBy: [{ lastMessageAt: "desc" }, { updatedAt: "desc" }],
  })
  const items = (await Promise.all(conversations.map(async (item) => {
    const unreadCount = await prisma.messageReceipt.count({
      where: { userId, readAt: null, message: { conversationId: item.id, deletedAt: null } },
    })
    return mapConversation(item, userId, unreadCount)
  }))).sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.updatedAt.localeCompare(a.updatedAt))
  return { items, totalUnread: items.reduce((total, item) => total + item.unreadCount, 0) }
}

export async function getConversation(conversationId: string, userId: string) {
  await requireConversationMember(conversationId, userId)
  const conversation = await prisma.conversation.findUnique({ where: { id: conversationId }, include: conversationInclude })
  if (!conversation) throw notFound("会话不存在")
  const unreadCount = await prisma.messageReceipt.count({
    where: { userId, readAt: null, message: { conversationId, deletedAt: null } },
  })
  return mapConversation(conversation, userId, unreadCount)
}

export async function updateConversationSettings(conversationId: string, userId: string, input: ConversationSettingsInput) {
  await requireConversationMember(conversationId, userId)
  await prisma.conversationSetting.upsert({
    where: { conversationId_userId: { conversationId, userId } },
    create: { conversationId, userId, ...input },
    update: { ...input, hiddenAt: null },
  })
  return getConversation(conversationId, userId)
}

export async function hideConversation(conversationId: string, userId: string) {
  await requireConversationMember(conversationId, userId)
  await prisma.conversationSetting.upsert({ where: { conversationId_userId: { conversationId, userId } }, create: { conversationId, userId, hiddenAt: new Date() }, update: { hiddenAt: new Date(), draft: null } })
  return { deleted: true as const }
}

export async function clearConversation(conversationId: string, userId: string) {
  const member = await requireConversationMember(conversationId, userId)
  await prisma.conversationSetting.upsert({ where: { conversationId_userId: { conversationId, userId } }, create: { conversationId, userId, clearBeforeSequence: member.conversation.sequence }, update: { clearBeforeSequence: member.conversation.sequence } })
  return { clearedBeforeSequence: member.conversation.sequence }
}

export async function markConversationRead(conversationId: string, userId: string, sequence?: number) {
  const member = await requireConversationMember(conversationId, userId)
  const readSequence = Math.min(sequence ?? member.conversation.sequence, member.conversation.sequence)
  await prisma.$transaction([
    prisma.conversationMember.update({ where: { conversationId_userId: { conversationId, userId } }, data: { lastReadSequence: { set: Math.max(member.lastReadSequence, readSequence) } } }),
    prisma.messageReceipt.updateMany({ where: { userId, message: { conversationId, sequence: { lte: readSequence } } }, data: { readAt: new Date() } }),
  ])
  return { conversationId, sequence: readSequence }
}
