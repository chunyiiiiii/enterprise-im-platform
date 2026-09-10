import type { SearchResultDTO } from "../../../../shared/contracts.js"
import { prisma } from "../../db.js"
import { listConversations } from "../conversations/conversation.service.js"
import { listFiles } from "../files/file.service.js"
import { mapMessage, messageInclude } from "../messages/message.mapper.js"
import { searchOrganization } from "../organizations/organization.service.js"

export async function globalSearch(userId: string, enterpriseId: string, keyword: string, conversationId?: string): Promise<SearchResultDTO> {
  const query = keyword.trim()
  if (!query) return { users: [], departments: [], conversations: [], messages: [], files: [] }

  const [organization, summary, messages, files] = await Promise.all([
    searchOrganization(enterpriseId, query),
    listConversations(userId),
    prisma.message.findMany({
      where: {
        deletedAt: null,
        content: { contains: query },
        ...(conversationId ? { conversationId } : {}),
        conversation: { deletedAt: null, members: { some: { userId, leftAt: null } } },
      },
      include: messageInclude,
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    listFiles(userId, query),
  ])

  const allowedConversation = new Set(summary.items.map((item) => item.id))
  return {
    users: organization.members.map((member) => member.user),
    departments: organization.departments,
    conversations: conversationId
      ? summary.items.filter((item) => item.id === conversationId)
      : summary.items.filter((item) => item.title.toLocaleLowerCase().includes(query.toLocaleLowerCase())),
    messages: messages.filter((message) => allowedConversation.has(message.conversationId)).map((message) => mapMessage(message, userId)),
    files: files.filter((file) => !conversationId || file.conversationId === conversationId),
  }
}
