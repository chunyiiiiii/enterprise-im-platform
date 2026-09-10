import { randomInt } from "node:crypto"
import type { Prisma } from "../../../generated/prisma/client.js"
import type { GroupDTO, UserDTO, UserPresence } from "../../../../shared/contracts.js"
import { prisma } from "../../db.js"
import { badRequest, conflict, forbidden, notFound } from "../../http/errors.js"
import { createSystemMessage } from "../messages/message.service.js"

const userInclude = { profile: true, departmentMemberships: true, _count: { select: { devices: true } } } satisfies Prisma.UserInclude
const groupInclude = {
  conversation: { include: { settings: true } },
  members: { include: { user: { include: userInclude } }, orderBy: [{ role: "asc" }, { joinedAt: "asc" }] },
  announcements: { orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }], take: 1 },
} satisfies Prisma.GroupInclude
type GroupRecord = Prisma.GroupGetPayload<{ include: typeof groupInclude }>

function mapUser(user: GroupRecord["members"][number]["user"]): UserDTO {
  const presence = (["online", "offline", "busy", "away"].includes(user.presence) ? user.presence : "offline") as UserPresence
  return { id: user.id, enterpriseId: user.enterpriseId, departmentIds: user.departmentMemberships.map((item) => item.departmentId), name: user.name, avatarUrl: user.avatarUrl, phone: user.phone, email: user.email, employeeNumber: user.employeeNumber, jobTitle: user.profile?.jobTitle ?? null, region: user.profile?.region ?? null, shortNumber: user.profile?.shortNumber ?? null, signature: user.profile?.signature ?? null, presence, accountStatus: user.status === "locked" ? "locked" : user.status === "active" ? "active" : "disabled", isOfficial: user.isOfficial, isRobot: user.isRobot, deviceCount: user._count.devices, multiDeviceEnabled: user.multiDeviceEnabled, maxDevices: user.maxDevices, createdAt: user.createdAt.toISOString(), updatedAt: user.updatedAt.toISOString() }
}

function mapGroup(group: GroupRecord, viewerId: string): GroupDTO {
  const announcement = group.announcements[0]
  return { id: group.id, conversationId: group.conversationId, number: group.number, name: group.name, avatarUrl: group.avatarUrl, ownerId: group.ownerId, members: group.members.map((member) => ({ user: mapUser(member.user), role: member.role === "owner" || member.role === "admin" ? member.role : "member", alias: member.alias, joinedAt: member.joinedAt.toISOString(), invitedBy: member.invitedBy })), announcement: announcement ? { id: announcement.id, groupId: announcement.groupId, authorId: announcement.authorId, content: announcement.content, isPinned: announcement.isPinned, createdAt: announcement.createdAt.toISOString(), updatedAt: announcement.updatedAt.toISOString() } : null, joinPolicy: group.joinPolicy === "approval" || group.joinPolicy === "open" ? group.joinPolicy : "invite", showMemberAliases: group.showMemberAliases, qrPayload: JSON.stringify({ type: "enterprise-group", groupId: group.id, number: group.number }), isSavedToContacts: group.conversation.settings.find((setting) => setting.userId === viewerId)?.isSavedToContacts ?? false, createdAt: group.createdAt.toISOString(), updatedAt: group.updatedAt.toISOString() }
}

async function getPolicy(enterpriseId: string) {
  const rows = await prisma.systemSetting.findMany({ where: { enterpriseId, key: { in: ["allowUserCreateGroup", "maxGroupsPerUser", "maxGroupMembers"] } } })
  const values = new Map<string, unknown>()
  for (const row of rows) {
    try { values.set(row.key, JSON.parse(row.valueJson) as unknown) } catch { values.set(row.key, null) }
  }
  return { allowUserCreateGroup: values.get("allowUserCreateGroup") !== false, maxGroupsPerUser: Number(values.get("maxGroupsPerUser") ?? 20), maxGroupMembers: Number(values.get("maxGroupMembers") ?? 500) }
}

async function requireGroup(groupId: string, userId: string) {
  const group = await prisma.group.findUnique({ where: { id: groupId }, include: groupInclude })
  if (!group || group.dissolvedAt || !group.members.some((member) => member.userId === userId)) throw notFound("群聊不存在")
  return group
}

async function requireManager(groupId: string, userId: string, ownerOnly = false) {
  const group = await requireGroup(groupId, userId)
  const member = group.members.find((item) => item.userId === userId)!
  if (ownerOnly ? member.role !== "owner" : !["owner", "admin"].includes(member.role)) throw forbidden(ownerOnly ? "仅群主可执行此操作" : "仅群主或管理员可执行此操作")
  return group
}

async function logOperation(groupId: string, operatorId: string, action: string, targetId?: string, detail?: unknown) {
  await prisma.groupOperationLog.create({ data: { groupId, operatorId, action, targetId, detailJson: JSON.stringify(detail ?? {}) } })
}

export async function createGroup(userId: string, enterpriseId: string, input: { name: string; memberIds: string[]; avatarUrl?: string; joinPolicy?: "invite" | "approval" | "open" }) {
  const policy = await getPolicy(enterpriseId)
  if (!policy.allowUserCreateGroup) throw forbidden("企业已禁止普通用户创建群聊")
  const owned = await prisma.group.count({ where: { ownerId: userId, dissolvedAt: null } })
  if (owned >= policy.maxGroupsPerUser) throw conflict("已达到个人建群数量上限")
  const memberIds = [...new Set([userId, ...input.memberIds])]
  if (memberIds.length < 2) throw badRequest("群聊至少需要两名成员")
  if (memberIds.length > policy.maxGroupMembers) throw badRequest(`群成员不能超过 ${policy.maxGroupMembers} 人`)
  const validUsers = await prisma.user.findMany({ where: { id: { in: memberIds }, enterpriseId, status: "active", deletedAt: null }, select: { id: true } })
  if (validUsers.length !== memberIds.length) throw badRequest("部分群成员不存在或不可用")
  const number = `${Date.now().toString().slice(-8)}${randomInt(1000, 9999)}`
  const group = await prisma.$transaction(async (transaction) => {
    const conversation = await transaction.conversation.create({ data: { enterpriseId, type: "group", title: input.name, avatarUrl: input.avatarUrl, members: { create: memberIds.map((id) => ({ userId: id, role: id === userId ? "owner" : "member" })) }, settings: { create: memberIds.map((id) => ({ userId: id })) } } })
    return transaction.group.create({ data: { conversationId: conversation.id, number, ownerId: userId, name: input.name, avatarUrl: input.avatarUrl, joinPolicy: input.joinPolicy ?? "invite", maxMembers: policy.maxGroupMembers, members: { create: memberIds.map((id) => ({ userId: id, role: id === userId ? "owner" : "member", invitedBy: id === userId ? null : userId })) } }, include: groupInclude })
  })
  await logOperation(group.id, userId, "group.create", undefined, { memberIds })
  await createSystemMessage(group.conversationId, userId, `“${input.name}”群聊已创建`)
  return mapGroup(await prisma.group.findUniqueOrThrow({ where: { id: group.id }, include: groupInclude }), userId)
}

export async function listGroups(userId: string, savedOnly = false) {
  const groups = await prisma.group.findMany({ where: { dissolvedAt: null, members: { some: { userId } }, ...(savedOnly ? { conversation: { settings: { some: { userId, isSavedToContacts: true } } } } : {}) }, include: groupInclude, orderBy: { updatedAt: "desc" } })
  return groups.map((group) => mapGroup(group, userId))
}

export async function getGroup(groupId: string, userId: string) { return mapGroup(await requireGroup(groupId, userId), userId) }

export async function updateGroup(groupId: string, userId: string, input: { name?: string; avatarUrl?: string | null; joinPolicy?: "invite" | "approval" | "open"; showMemberAliases?: boolean }) {
  const group = await requireManager(groupId, userId)
  const updated = await prisma.$transaction(async (transaction) => {
    const result = await transaction.group.update({ where: { id: groupId }, data: input, include: groupInclude })
    if (input.name !== undefined || input.avatarUrl !== undefined) await transaction.conversation.update({ where: { id: group.conversationId }, data: { title: input.name, avatarUrl: input.avatarUrl } })
    return result
  })
  await logOperation(groupId, userId, "group.update", undefined, input)
  await createSystemMessage(group.conversationId, userId, "群聊资料已更新")
  return mapGroup(updated, userId)
}

export async function addGroupMembers(groupId: string, userId: string, memberIds: string[]) {
  const group = await requireManager(groupId, userId)
  const unique = [...new Set(memberIds)].filter((id) => !group.members.some((member) => member.userId === id))
  if (group.members.length + unique.length > group.maxMembers) throw conflict("加入后将超过群成员上限")
  const users = await prisma.user.findMany({ where: { id: { in: unique }, enterpriseId: group.conversation.enterpriseId, status: "active", deletedAt: null }, select: { id: true, name: true } })
  if (users.length !== unique.length) throw badRequest("部分用户不存在或不可用")
  await prisma.$transaction(async (transaction) => {
    for (const memberId of unique) {
      await transaction.groupMember.upsert({ where: { groupId_userId: { groupId, userId: memberId } }, create: { groupId, userId: memberId, invitedBy: userId }, update: { role: "member", invitedBy: userId } })
      await transaction.conversationMember.upsert({ where: { conversationId_userId: { conversationId: group.conversationId, userId: memberId } }, create: { conversationId: group.conversationId, userId: memberId }, update: { leftAt: null, role: "member" } })
      await transaction.conversationSetting.upsert({ where: { conversationId_userId: { conversationId: group.conversationId, userId: memberId } }, create: { conversationId: group.conversationId, userId: memberId }, update: { hiddenAt: null } })
    }
  })
  await logOperation(groupId, userId, "group.members.add", undefined, { memberIds: unique })
  await createSystemMessage(group.conversationId, userId, `${users.map((item) => item.name).join("、")} 加入了群聊`)
  return getGroup(groupId, userId)
}

export async function removeGroupMember(groupId: string, userId: string, targetId: string) {
  const group = await requireManager(groupId, userId)
  const target = group.members.find((member) => member.userId === targetId)
  if (!target) throw notFound("群成员不存在")
  if (target.role === "owner") throw forbidden("不能移除群主")
  if (userId !== group.ownerId && target.role === "admin") throw forbidden("管理员不能移除其他管理员")
  await createSystemMessage(group.conversationId, userId, `${target.user.name} 已被移出群聊`)
  await prisma.$transaction([prisma.groupMember.delete({ where: { groupId_userId: { groupId, userId: targetId } } }), prisma.conversationMember.update({ where: { conversationId_userId: { conversationId: group.conversationId, userId: targetId } }, data: { leftAt: new Date() } })])
  await logOperation(groupId, userId, "group.member.remove", targetId)
  return { removed: true as const }
}

export async function updateGroupMember(groupId: string, userId: string, targetId: string, input: { role?: "admin" | "member"; alias?: string | null; mutedUntil?: string | null }) {
  const group = input.role !== undefined || input.mutedUntil !== undefined ? await requireManager(groupId, userId) : await requireGroup(groupId, userId)
  if (userId !== targetId && !["owner", "admin"].includes(group.members.find((member) => member.userId === userId)?.role ?? "")) throw forbidden("只能修改自己的群昵称")
  if (targetId === group.ownerId && input.role) throw forbidden("不能修改群主角色")
  await prisma.groupMember.update({ where: { groupId_userId: { groupId, userId: targetId } }, data: { role: input.role, alias: input.alias, mutedUntil: input.mutedUntil === undefined ? undefined : input.mutedUntil ? new Date(input.mutedUntil) : null } })
  if (input.role) await prisma.conversationMember.update({ where: { conversationId_userId: { conversationId: group.conversationId, userId: targetId } }, data: { role: input.role } })
  await logOperation(groupId, userId, "group.member.update", targetId, input)
  return getGroup(groupId, userId)
}

export async function leaveGroup(groupId: string, userId: string) {
  const group = await requireGroup(groupId, userId)
  if (group.ownerId === userId) throw conflict("群主必须先转让群主或解散群聊")
  const actor = group.members.find((member) => member.userId === userId)!
  await createSystemMessage(group.conversationId, userId, `${actor.user.name} 退出了群聊`)
  await prisma.$transaction([prisma.groupMember.delete({ where: { groupId_userId: { groupId, userId } } }), prisma.conversationMember.update({ where: { conversationId_userId: { conversationId: group.conversationId, userId } }, data: { leftAt: new Date() } })])
  await logOperation(groupId, userId, "group.leave", userId)
  return { left: true as const }
}

export async function transferGroup(groupId: string, userId: string, targetId: string) {
  const group = await requireManager(groupId, userId, true)
  if (!group.members.some((member) => member.userId === targetId) || targetId === userId) throw badRequest("新群主必须是其他群成员")
  await prisma.$transaction([prisma.group.update({ where: { id: groupId }, data: { ownerId: targetId } }), prisma.groupMember.update({ where: { groupId_userId: { groupId, userId } }, data: { role: "member" } }), prisma.groupMember.update({ where: { groupId_userId: { groupId, userId: targetId } }, data: { role: "owner" } }), prisma.conversationMember.update({ where: { conversationId_userId: { conversationId: group.conversationId, userId } }, data: { role: "member" } }), prisma.conversationMember.update({ where: { conversationId_userId: { conversationId: group.conversationId, userId: targetId } }, data: { role: "owner" } })])
  await logOperation(groupId, userId, "group.owner.transfer", targetId)
  await createSystemMessage(group.conversationId, userId, "群主已完成转让")
  return getGroup(groupId, targetId)
}

export async function dissolveGroup(groupId: string, userId: string) {
  const group = await requireManager(groupId, userId, true)
  await createSystemMessage(group.conversationId, userId, "群聊已由群主解散")
  await prisma.$transaction([prisma.group.update({ where: { id: groupId }, data: { dissolvedAt: new Date() } }), prisma.conversation.update({ where: { id: group.conversationId }, data: { deletedAt: new Date() } }), prisma.conversationMember.updateMany({ where: { conversationId: group.conversationId }, data: { leftAt: new Date() } })])
  await logOperation(groupId, userId, "group.dissolve")
  return { dissolved: true as const }
}

export async function publishAnnouncement(groupId: string, userId: string, content: string, isPinned: boolean) {
  const group = await requireManager(groupId, userId)
  if (isPinned) await prisma.groupAnnouncement.updateMany({ where: { groupId }, data: { isPinned: false } })
  const announcement = await prisma.groupAnnouncement.create({ data: { groupId, authorId: userId, content, isPinned } })
  await logOperation(groupId, userId, "group.announcement.publish", announcement.id, { isPinned })
  await createSystemMessage(group.conversationId, userId, `群公告：${content}`)
  return { id: announcement.id, groupId, authorId: userId, content, isPinned, createdAt: announcement.createdAt.toISOString(), updatedAt: announcement.updatedAt.toISOString() }
}

export async function saveGroup(groupId: string, userId: string, saved: boolean) {
  const group = await requireGroup(groupId, userId)
  await prisma.conversationSetting.upsert({ where: { conversationId_userId: { conversationId: group.conversationId, userId } }, create: { conversationId: group.conversationId, userId, isSavedToContacts: saved }, update: { isSavedToContacts: saved } })
  return { saved }
}

export async function complainGroup(groupId: string, userId: string, enterpriseId: string, reason: string, detail?: string) {
  await requireGroup(groupId, userId)
  const complaint = await prisma.complaint.create({ data: { enterpriseId, reporterId: userId, targetType: "group", targetId: groupId, reason, detail } })
  return { id: complaint.id, status: complaint.status }
}

export async function searchGroupMessages(groupId: string, userId: string, keyword: string) {
  const group = await requireGroup(groupId, userId)
  const setting = group.conversation.settings.find((item) => item.userId === userId)
  const items = await prisma.message.findMany({ where: { conversationId: group.conversationId, deletedAt: null, sequence: { gt: setting?.clearBeforeSequence ?? 0 }, content: { contains: keyword } }, orderBy: { sequence: "desc" }, take: 100 })
  return items.map((item) => ({ id: item.id, sequence: item.sequence, senderId: item.senderId, type: item.type, content: item.content, createdAt: item.createdAt.toISOString() }))
}
