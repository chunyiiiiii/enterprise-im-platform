import { create } from "zustand"
import type { Session, Message, User, Group } from "@/types"
import type { ConversationDTO, GroupDTO, MessageDTO, SendMessageRequest } from "@shared/contracts"
import { conversationApi } from "@/services/conversation-api"
import { groupApi } from "@/services/group-api"
import { messageApi } from "@/services/message-api"
import { socketService, type SocketConnectionState } from "@/services/socket"
import { useAuthStore } from "@/stores/useAuthStore"

function mapServerMessage(message: MessageDTO): Message {
  const durationMatch = message.type === "voice" ? message.content.match(/\((\d+)s\)/) : null
  return { id: message.id, sessionId: message.conversationId, senderId: message.senderId, content: message.content, type: message.type, timestamp: new Date(message.createdAt).getTime(), status: message.status === "blocked" ? "failed" : message.readBy.some((userId) => userId !== message.senderId) ? "read" : "sent", fileId: message.attachment?.fileId, fileUrl: message.attachment?.previewUrl ?? message.attachment?.downloadUrl, fileName: message.attachment?.name, fileSize: message.attachment?.size, voiceDuration: message.attachment?.durationSeconds ?? (durationMatch ? Number(durationMatch[1]) : undefined), cardInfo: message.cardUserId ? { userId: message.cardUserId, name: message.content, avatar: "" } : undefined, isReadAfterBurn: message.isReadAfterBurn, isRecall: message.status === "recalled", quoteId: message.quotedMessageId ?? undefined, readBy: message.readBy, likes: message.likedBy, isEdited: message.status === "edited", sequence: message.sequence }
}

function mapServerConversation(conversation: ConversationDTO, currentUserId: string): Session {
  const target = conversation.members.find((member) => member.userId !== currentUserId)
  return { id: conversation.id, targetId: conversation.type === "group" ? conversation.id : target?.userId ?? conversation.id, type: conversation.type === "group" ? "group" : "single", name: conversation.title, avatar: conversation.avatarUrl ?? "", lastMessage: conversation.lastMessage ? mapServerMessage(conversation.lastMessage) : undefined, unreadCount: conversation.unreadCount, isPinned: conversation.isPinned, isMuted: conversation.isMuted, isSavedToContacts: conversation.isSavedToContacts, draft: conversation.draft ?? undefined, updatedAt: new Date(conversation.updatedAt).getTime() }
}

function mapServerGroup(group: GroupDTO): Group {
  return { id: group.id, name: group.name, avatar: group.avatarUrl ?? "", members: group.members.map((member) => member.user.id), ownerId: group.ownerId, notice: group.announcement?.content, memberAliases: Object.fromEntries(group.members.filter((member) => member.alias).map((member) => [member.user.id, member.alias!])), createdAt: new Date(group.createdAt).getTime(), number: group.number, qrPayload: group.qrPayload }
}

function mapGroupMemberUser(member: GroupDTO["members"][number]): User {
  const user = member.user
  return { id: user.id, name: user.name, avatar: user.avatarUrl ?? "", status: user.presence, email: user.email ?? undefined, phone: user.phone ?? undefined, region: user.region ?? undefined, signature: user.signature ?? undefined, isOfficial: user.isOfficial, isRobot: user.isRobot }
}

function updateGroupCopies(groups: Record<string, Group>, groupId: string, update: (group: Group) => Group) {
  const canonicalId = groups[groupId]?.id ?? groupId
  return Object.fromEntries(Object.entries(groups).map(([key, group]) => [key, group.id === canonicalId ? update(group) : group]))
}

interface ChatState {
  sessions: Session[]
  activeSessionId: string | null
  messages: Record<string, Message[]> // Key: sessionId, Value: Messages
  messageCursors: Record<string, string | null>
  favorites: Message[]
  users: Record<string, User> // Cache of users
  groups: Record<string, Group> // Cache of groups
  connectionState: SocketConnectionState
  syncing: boolean
  syncError: string | null
  currentUserId: string | null
  
  setActiveSession: (id: string | null) => void
  addMessage: (sessionId: string, message: Message) => void
  setMessages: (sessionId: string, messages: Message[]) => void
  createSession: (targetId: string, type: "single") => Promise<string | null>
  createGroup: (name: string, memberIds: string[]) => void
  deleteSession: (id: string) => void
  clearMessages: (sessionId: string) => void
  updateSession: (id: string, updates: Partial<Session>) => void
  deleteMessage: (sessionId: string, messageId: string) => void
  recallMessage: (sessionId: string, messageId: string) => Promise<void>
  updateGroup: (groupId: string, updates: Partial<Group>) => void
  addUser: (user: User) => void
  addMember: (groupId: string, userId: string) => void
  removeMember: (groupId: string, userId: string) => void
  setMemberAlias: (groupId: string, userId: string, alias: string) => void
  forwardMessages: (sourceSessionId: string, messageIds: string[], targetIds: string[], mode?: 'single' | 'combine') => void
  updateMessage: (sessionId: string, messageId: string, updates: Partial<Message>) => void
  addFavorite: (message: Message) => void
  removeFavorite: (messageId: string) => void
  markMessageAsRead: (sessionId: string, messageId: string, userId: string) => void
  toggleLikeMessage: (sessionId: string, messageId: string, userId: string) => void
  editMessage: (sessionId: string, messageId: string, newContent: string) => void
  typingStatus: Record<string, { userId: string, username: string, timestamp: number }[]> // sessionId -> typing users
  setTyping: (sessionId: string, userId: string, username: string, isTyping: boolean) => void
  setDraft: (sessionId: string, draft: string) => void
  resendMessage: (sessionId: string, messageId: string) => void
  transferGroupOwner: (groupId: string, newOwnerId: string) => void
  syncConversations: (currentUserId: string) => Promise<void>
  loadMessages: (conversationId: string) => Promise<void>
  loadMoreMessages: (conversationId: string) => Promise<void>
  sendServerMessage: (input: SendMessageRequest) => Promise<Message>
  connectRealtime: (currentUserId: string) => () => void
  loadFavorites: () => Promise<void>
  reset: () => void
}

export const useChatStore = create<ChatState>((set, get) => ({
  sessions: [],
  activeSessionId: null,
  messages: {}, // Will load on demand or init
  messageCursors: {},
  favorites: [],
  typingStatus: {},
  users: {},
  groups: {},
  connectionState: "disconnected",
  syncing: false,
  syncError: null,
  currentUserId: null,

  syncConversations: async (currentUserId) => {
    set({ syncing: true, syncError: null, currentUserId })
    try {
      const [summary, serverGroups] = await Promise.all([conversationApi.list(), groupApi.list()])
      if (get().currentUserId !== currentUserId) return
      const users = { ...get().users }
      serverGroups.flatMap((group) => group.members).forEach((member) => { users[member.user.id] = { id: member.user.id, name: member.user.name, avatar: member.user.avatarUrl ?? "", status: member.user.presence, email: member.user.email ?? undefined, phone: member.user.phone ?? undefined, signature: member.user.signature ?? undefined, isOfficial: member.user.isOfficial, isRobot: member.user.isRobot } })
      const mappedGroups = serverGroups.map(mapServerGroup)
      const groups = Object.fromEntries(serverGroups.flatMap((group, index) => [[group.id, mappedGroups[index]!], [group.conversationId, mappedGroups[index]!]]))
      const sessions = summary.items.map((item) => { const session = mapServerConversation(item, currentUserId); const group = serverGroups.find((candidate) => candidate.conversationId === item.id); return group ? { ...session, targetId: group.id } : session })
      set({ sessions, groups, users, syncing: false })
    } catch (error) {
      if (get().currentUserId === currentUserId) set({ syncing: false, syncError: error instanceof Error ? error.message : "会话同步失败" })
    }
  },

  reset: () => set({
    sessions: [],
    activeSessionId: null,
    messages: {},
    messageCursors: {},
    favorites: [],
    typingStatus: {},
    users: {},
    groups: {},
    connectionState: "disconnected",
    syncing: false,
    syncError: null,
    currentUserId: null,
  }),

  loadMessages: async (conversationId) => {
    const page = await messageApi.list(conversationId)
    const loadedMessages = page.items.map(mapServerMessage)
    set((state) => ({ messages: { ...state.messages, [conversationId]: loadedMessages }, messageCursors: { ...state.messageCursors, [conversationId]: page.nextCursor } }))
    const latestSequence = loadedMessages.at(-1)?.sequence
    if (get().activeSessionId === conversationId && latestSequence !== undefined) {
      socketService.emit("message.read", { conversationId, sequence: latestSequence }, () => undefined)
    }
  },

  loadMoreMessages: async (conversationId) => {
    const cursor = get().messageCursors[conversationId]
    if (!cursor) return
    const page = await messageApi.list(conversationId, cursor)
    set((state) => ({ messages: { ...state.messages, [conversationId]: [...page.items.map(mapServerMessage), ...(state.messages[conversationId] ?? [])] }, messageCursors: { ...state.messageCursors, [conversationId]: page.nextCursor } }))
  },

  loadFavorites: async () => {
    const favorites = await messageApi.favorites()
    set({ favorites: favorites.map((item) => ({ ...mapServerMessage(item.message), senderName: item.sender?.name, senderAvatar: item.sender?.avatarUrl ?? undefined })) })
  },

  sendServerMessage: async (input) => {
    const optimistic: Message = { id: input.clientMessageId, sessionId: input.conversationId, senderId: get().currentUserId ?? "self", content: input.content, type: input.type, timestamp: Date.now(), status: "sending", isReadAfterBurn: input.isReadAfterBurn, quoteId: input.quotedMessageId }
    get().addMessage(input.conversationId, optimistic)
    try {
      const sent = mapServerMessage(await messageApi.send(input))
      set((state) => ({ messages: { ...state.messages, [input.conversationId]: (state.messages[input.conversationId] ?? []).map((item) => item.id === input.clientMessageId ? sent : item) } }))
      return sent
    } catch (error) {
      get().updateMessage(input.conversationId, input.clientMessageId, { status: "failed" })
      throw error
    }
  },

  connectRealtime: (currentUserId) => {
    const cleanups = [
      socketService.subscribeConnectionState(() => set({ connectionState: socketService.getConnectionState() })),
      socketService.on("message.created", (message) => {
        if (message.senderId === currentUserId) return
        get().addMessage(message.conversationId, mapServerMessage(message))
        if (get().activeSessionId === message.conversationId) {
          socketService.emit("message.read", { conversationId: message.conversationId, sequence: message.sequence }, () => undefined)
        }
      }),
      socketService.on("message.updated", (message) => get().updateMessage(message.conversationId, message.id, mapServerMessage(message))),
      socketService.on("message.recalled", (message) => get().updateMessage(message.conversationId, message.id, mapServerMessage(message))),
      socketService.on("message.read", (payload) => set((state) => ({
        messages: {
          ...state.messages,
          [payload.conversationId]: (state.messages[payload.conversationId] ?? []).map(
            (message) => message.sequence !== undefined && message.sequence <= payload.sequence
              ? {
                  ...message,
                  status: "read" as const,
                  readBy: [...new Set([...(message.readBy ?? []), payload.userId])],
                }
              : message,
          ),
        },
      }))),
      socketService.on("typing.updated", (payload) => get().setTyping(payload.conversationId, payload.userId, get().users[payload.userId]?.name ?? "群成员", payload.isTyping)),
      socketService.on("presence.updated", (payload) => {
        if (payload.userId === currentUserId) {
          useAuthStore.setState((state) => ({ user: state.user ? { ...state.user, status: payload.presence } : null }))
        }
        set((state) => {
          const user = state.users[payload.userId]
          return user
            ? { users: { ...state.users, [payload.userId]: { ...user, status: payload.presence } } }
            : {}
        })
      }),
      socketService.on("sync.required", () => { void get().syncConversations(currentUserId) }),
      socketService.on("session.kicked", () => socketService.disconnect()),
    ]
    socketService.connect()
    set({ connectionState: socketService.getConnectionState() })
    return () => { cleanups.forEach((cleanup) => cleanup()); socketService.disconnect() }
  },

  setDraft: (sessionId, draft) =>
    (set((state) => ({
      sessions: state.sessions.map((s) =>
        s.id === sessionId ? { ...s, draft } : s
      ),
    })), void conversationApi.updateSettings(sessionId, { draft }).catch(() => undefined)),

  resendMessage: (sessionId, messageId) => {
    set((state) => {
        const sessionMessages = state.messages[sessionId] || []
        const msgIndex = sessionMessages.findIndex(m => m.id === messageId)
        if (msgIndex === -1) return state
        
        const newMessages = [...sessionMessages]
        newMessages[msgIndex] = { ...newMessages[msgIndex], status: 'sending', timestamp: Date.now() }
        
        return {
            messages: {
                ...state.messages,
                [sessionId]: newMessages
            },
            sessions: state.sessions.map(s => 
                s.id === sessionId 
                  ? { ...s, lastMessage: newMessages[msgIndex], updatedAt: newMessages[msgIndex].timestamp }
                  : s
            ).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        }
    })

    // Simulate sending success
    setTimeout(() => {
        set((state) => {
            const sessionMessages = state.messages[sessionId] || []
            const msgIndex = sessionMessages.findIndex(m => m.id === messageId)
            if (msgIndex === -1) return state
            
            const newMessages = [...sessionMessages]
            newMessages[msgIndex] = { ...newMessages[msgIndex], status: 'sent' }
            
            return {
                messages: {
                    ...state.messages,
                    [sessionId]: newMessages
                }
            }
        })
    }, 1000)
  },

  transferGroupOwner: (groupId, newOwnerId) => {
    const serverGroupId = get().groups[groupId]?.id ?? groupId
    void groupApi.transfer(serverGroupId, newOwnerId).catch((error) => set({ syncError: error instanceof Error ? error.message : "群主转让失败" }))
    set((state) => {
        const group = state.groups[groupId]
        if (!group) return state
        
        const newOwnerName = state.users[newOwnerId]?.name || "未知用户"
        
        // System message
        const systemMsg: Message = {
            id: Date.now().toString(),
            sessionId: groupId,
            senderId: "system",
            content: `群主已转让给 ${newOwnerName}`,
            type: "system",
            timestamp: Date.now(),
            status: "read"
        }

        return {
            groups: {
                ...state.groups,
                [groupId]: { ...group, ownerId: newOwnerId }
            },
            messages: {
                ...state.messages,
                [groupId]: [...(state.messages[groupId] || []), systemMsg]
            },
            sessions: state.sessions.map(s => 
                s.id === groupId 
                  ? { ...s, lastMessage: systemMsg, updatedAt: systemMsg.timestamp }
                  : s
            ).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        }
    })
  },

  setActiveSession: (id) => (set((state) => ({
      activeSessionId: id,
      sessions: state.sessions.map(s => 
          s.id === id ? { ...s, unreadCount: 0 } : s
      )
  })), id ? void conversationApi.markRead(id).catch(() => undefined) : undefined),
  
  setTyping: (sessionId, userId, username, isTyping) => set(state => {
      const currentTyping = state.typingStatus[sessionId] || []
      let newTyping = [...currentTyping]
      
      if (isTyping) {
          const existing = newTyping.find(t => t.userId === userId)
          if (existing) {
              existing.timestamp = Date.now()
          } else {
              newTyping.push({ userId, username, timestamp: Date.now() })
          }
      } else {
          newTyping = newTyping.filter(t => t.userId !== userId)
      }
      
      return {
          typingStatus: {
              ...state.typingStatus,
              [sessionId]: newTyping
          }
      }
  }),

  updateGroup: (groupId, updates) =>
    (set((state) => {
      const group = state.groups[groupId]
      if (!group) return state
      
      const newMessages = { ...state.messages }
      const sessionMessages = [...(state.messages[groupId] || [])]
      
      let hasUpdates = false
      if (updates.name && updates.name !== group.name) {
          sessionMessages.push({
              id: `sys-${Date.now()}`,
              sessionId: groupId,
              senderId: 'system',
              content: `群名称已修改为 "${updates.name}"`,
              type: 'system',
              timestamp: Date.now(),
              status: 'sent'
          })
          hasUpdates = true
      }
      
      if (updates.notice && updates.notice !== group.notice) {
          sessionMessages.push({
              id: `sys-${Date.now()}-notice`,
              sessionId: groupId,
              senderId: 'system',
              content: `群公告已更新: ${updates.notice}`,
              type: 'system',
              timestamp: Date.now(),
              status: 'sent'
          })
          hasUpdates = true
      }
      
      if (hasUpdates) {
          newMessages[groupId] = sessionMessages
      }

      return {
        groups: updateGroupCopies(state.groups, groupId, (item) => ({ ...item, ...updates })),
        messages: newMessages,
        // Also update session name/avatar if changed
        sessions: state.sessions.map(s => 
          s.targetId === groupId 
            ? { ...s, name: updates.name || s.name, avatar: updates.avatar || s.avatar }
            : s
        )
      }
    }), void groupApi.update(get().groups[groupId]?.id ?? groupId, { name: updates.name, avatarUrl: updates.avatar }).catch((error) => set({ syncError: error instanceof Error ? error.message : "群聊更新失败" })), updates.notice !== undefined ? void groupApi.publishAnnouncement(get().groups[groupId]?.id ?? groupId, updates.notice, true).catch((error) => set({ syncError: error instanceof Error ? error.message : "群公告发布失败" })) : undefined),

  addUser: (user) => 
    set((state) => ({
      users: { ...state.users, [user.id]: user }
    })),

  addMember: (groupId, userId) =>
    (set((state) => {
       const group = state.groups[groupId]
       if (!group || group.members.includes(userId)) return state
       
       const newMembers = [...group.members, userId]
       const user = state.users[userId]
       
       const sysMsg: Message = {
          id: `sys-${Date.now()}`,
          sessionId: groupId,
          senderId: 'system',
          content: `${user?.name || userId} 加入了群聊`,
          type: 'system',
          timestamp: Date.now(),
          status: 'sent'
       }
       
       return {
         groups: updateGroupCopies(state.groups, groupId, (item) => ({ ...item, members: newMembers })),
         messages: {
             ...state.messages,
             [groupId]: [...(state.messages[groupId] || []), sysMsg]
         }
       }
    }), void groupApi.addMembers(get().groups[groupId]?.id ?? groupId, [userId]).then((updated) => set((state) => ({
      groups: updateGroupCopies(state.groups, updated.id, () => mapServerGroup(updated)),
      users: { ...state.users, ...Object.fromEntries(updated.members.map((member) => [member.user.id, mapGroupMemberUser(member)])) },
    }))).catch((error) => set({ syncError: error instanceof Error ? error.message : "邀请成员失败" }))),

  updateMessage: (sessionId, messageId, updates) =>
    set((state) => ({
      messages: {
        ...state.messages,
        [sessionId]: (state.messages[sessionId] || []).map((m) =>
          m.id === messageId ? { ...m, ...updates } : m
        ),
      },
    })),

  removeMember: (groupId, userId) =>
    (set((state) => {
       const group = state.groups[groupId]
       if (!group) return state
       
       const newMembers = group.members.filter(id => id !== userId)
       const user = state.users[userId]
       
       const sysMsg: Message = {
          id: `sys-${Date.now()}`,
          sessionId: groupId,
          senderId: 'system',
          content: `${user?.name || userId} 离开了群聊`,
          type: 'system',
          timestamp: Date.now(),
          status: 'sent'
       }
       
       return {
         groups: updateGroupCopies(state.groups, groupId, (item) => ({ ...item, members: newMembers })),
         messages: {
             ...state.messages,
             [groupId]: [...(state.messages[groupId] || []), sysMsg]
         }
       }
    }), void groupApi.removeMember(get().groups[groupId]?.id ?? groupId, userId).catch((error) => set({ syncError: error instanceof Error ? error.message : "移除成员失败" }))),

  setMemberAlias: (groupId, userId, alias) =>
    (set((state) => {
      const group = state.groups[groupId]
      if (!group) return state

      const newAliases = { ...group.memberAliases, [userId]: alias }
      return { groups: updateGroupCopies(state.groups, groupId, (item) => ({ ...item, memberAliases: newAliases })) }
    }), void groupApi.updateMember(get().groups[groupId]?.id ?? groupId, userId, { alias }).then((updated) => set((state) => ({
      groups: updateGroupCopies(state.groups, updated.id, () => mapServerGroup(updated)),
    }))).catch((error) => set({ syncError: error instanceof Error ? error.message : "群昵称更新失败" }))),

  forwardMessages: (sourceSessionId, messageIds, targetIds, mode = 'single') =>
    (set((state) => {
      const sourceMessages = state.messages[sourceSessionId] || []
      const messagesToForward = sourceMessages.filter(m => messageIds.includes(m.id))
      if (messagesToForward.length === 0) return state

      let newSessions = [...state.sessions]
      const newMessages = { ...state.messages }

      targetIds.forEach(targetId => {
        // 1. Check if session exists
        let session = newSessions.find(s => s.targetId === targetId)
        
        // 2. Create if not exists
        if (!session) {
          let name = "New Chat"
          let avatar = ""
          let type: 'single' | 'group' = 'single'
          
          if (state.users[targetId]) {
            const user = state.users[targetId]
            name = user.name
            avatar = user.avatar
            type = 'single'
          } else if (state.groups[targetId]) {
            const group = state.groups[targetId]
            name = group.name
            avatar = group.avatar
            type = 'group'
          }
          
          const createdSession: Session = {
            id: targetId,
            targetId,
            type,
            name,
            avatar,
            unreadCount: 0,
            updatedAt: Date.now(),
            isPinned: false,
            isMuted: false,
            isStrongReminder: false
          }
          session = createdSession
          newSessions.push(createdSession)
        }

        // 3. Add Messages
        const currentMessages = newMessages[targetId] || []
        let forwardedMessages: Message[] = []

        if (mode === 'combine') {
            const recordContent = messagesToForward.map(m => {
                const senderName = state.users[m.senderId]?.name || "未知用户"
                let content = m.content
                if (m.type === 'image') content = '[图片]'
                if (m.type === 'voice') content = '[语音]'
                if (m.type === 'file') content = '[文件]'
                if (m.type === 'card') content = '[名片]'
                if (m.type === 'video') content = '[视频]'
                return `${senderName}: ${content}`
            })
            
            const sourceName = state.users[sourceSessionId]?.name || state.groups[sourceSessionId]?.name || "会话"
            const title = `${sourceName}的聊天记录`
            
            const recordMsg: Message = {
                id: `record-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                sessionId: targetId,
                senderId: '1', // Current user
                content: "[聊天记录]",
                type: 'record',
                timestamp: Date.now(),
                status: 'sent',
                recordInfo: {
                    title: title,
                    content: recordContent.slice(0, 4) // Preview first 4 lines
                }
            }
            forwardedMessages = [recordMsg]
        } else {
            forwardedMessages = messagesToForward.map(originalMsg => ({
              ...originalMsg,
              id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
              senderId: '1', // Current user
              timestamp: Date.now(),
              status: 'sent' as const
            }))
        }
        
        newMessages[targetId] = [...currentMessages, ...forwardedMessages]

        // 4. Update Session Last Message
        const lastMsg = forwardedMessages[forwardedMessages.length - 1]
        newSessions = newSessions.map(s => 
          s.targetId === targetId 
            ? { ...s, lastMessage: lastMsg, updatedAt: lastMsg.timestamp }
            : s
        )
      })

      return {
        sessions: newSessions.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
        messages: newMessages
      }
    }), void messageApi.forward(messageIds, targetIds.map((targetId) => get().sessions.find((session) => session.targetId === targetId || session.id === targetId)?.id).filter((value): value is string => Boolean(value)), mode === "combine" ? "bundle" : "individual").catch((error) => set({ syncError: error instanceof Error ? error.message : "消息转发失败" }))),

  addMessage: (sessionId, message) => 
    set((state) => ({
      messages: {
        ...state.messages,
        [sessionId]: [...(state.messages[sessionId] || []), message],
      },
      // Also update last message in session
      sessions: state.sessions.map((s) => {
        if (s.id === sessionId) {
            const isOwnMessage = message.senderId === state.currentUserId || message.senderId === "self"
            const isUnread = !isOwnMessage && state.activeSessionId !== sessionId
            return { 
                ...s, 
                lastMessage: message, 
                unreadCount: isUnread ? (s.unreadCount || 0) + 1 : 0, 
                updatedAt: message.timestamp 
            }
        }
        return s
      }).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    })),

  deleteMessage: (sessionId, messageId) => 
    set(state => {
      const messages = state.messages[sessionId] || []
      const newMessages = messages.filter(m => m.id !== messageId)
      
      // Update session last message if needed
      const updatedSessions = state.sessions.map(s => {
          if (s.id === sessionId && s.lastMessage?.id === messageId) {
              return { ...s, lastMessage: newMessages[newMessages.length - 1], updatedAt: newMessages[newMessages.length - 1]?.timestamp || s.updatedAt }
          }
          return s
      })

      return {
          messages: {
              ...state.messages,
              [sessionId]: newMessages
          },
          sessions: updatedSessions
      }
    }),
  
  recallMessage: async (sessionId, messageId) => {
    const updated = await messageApi.recall(messageId)
    get().updateMessage(sessionId, messageId, mapServerMessage(updated))
  },

  editMessage: (sessionId, messageId, newContent) => 
    (set(state => ({
        messages: {
            ...state.messages,
            [sessionId]: (state.messages[sessionId] || []).map(m => 
                m.id === messageId ? { ...m, content: newContent, isEdited: true } : m
            )
        }
    })), void messageApi.edit(messageId, newContent).then((updated) => get().updateMessage(sessionId, messageId, mapServerMessage(updated))).catch((error) => set({ syncError: error instanceof Error ? error.message : "消息编辑失败" }))),

  setMessages: (sessionId, messages) => 
    set((state) => ({
      messages: {
        ...state.messages,
        [sessionId]: messages,
      },
    })),
  
  clearMessages: (sessionId) =>
    (set((state) => ({
      messages: {
        ...state.messages,
        [sessionId]: [],
      },
      sessions: state.sessions.map((s) =>
        s.id === sessionId ? { ...s, lastMessage: undefined } : s
      ),
    })), void conversationApi.clear(sessionId).catch((error) => set({ syncError: error instanceof Error ? error.message : "清空记录失败" }))),

  createSession: async (targetId) => {
    const { sessions } = get()
    const existing = sessions.find((s) => s.targetId === targetId)
    if (existing) {
      set({ activeSessionId: existing.id })
      return existing.id
    }
    try {
      const created = await conversationApi.createDirect(targetId)
      const currentUserId = created.members.find((member) => member.userId !== targetId)?.userId ?? ""
      set((state) => ({
        sessions: [mapServerConversation(created, currentUserId), ...state.sessions],
        activeSessionId: created.id,
      }))
      return created.id
    } catch (error) {
      set({ syncError: error instanceof Error ? error.message : "创建会话失败" })
      return null
    }
  },

  createGroup: (name, memberIds) => {
    void groupApi.create({ name, memberIds: memberIds.filter((memberId) => memberId !== "1") }).then((created) => {
      const group = mapServerGroup(created)
      const session = { ...mapServerConversation({ id: created.conversationId, type: "group", title: created.name, avatarUrl: created.avatarUrl, members: created.members.map((member) => ({ userId: member.user.id, displayName: member.alias ?? member.user.name, role: member.role, joinedAt: member.joinedAt, lastReadSequence: 0 })), lastMessage: null, unreadCount: 0, isPinned: false, isMuted: false, draft: null, isSavedToContacts: created.isSavedToContacts, updatedAt: created.updatedAt }, created.ownerId), targetId: created.id }
      set((state) => ({ groups: { ...state.groups, [group.id]: group, [created.conversationId]: group }, sessions: [session, ...state.sessions], activeSessionId: created.conversationId }))
    }).catch((error) => set({ syncError: error instanceof Error ? error.message : "创建群聊失败" }))
  },

  deleteSession: (id) => 
    (set((state) => ({
      sessions: state.sessions.filter((s) => s.id !== id),
      activeSessionId: state.activeSessionId === id ? null : state.activeSessionId,
    })), void conversationApi.remove(id).catch(() => undefined)),

  updateSession: (id: string, updates: Partial<Session>) =>
    (set((state) => ({
      sessions: state.sessions.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    })), void conversationApi.updateSettings(id, { isPinned: updates.isPinned, isMuted: updates.isMuted, isSavedToContacts: updates.isSavedToContacts, draft: updates.draft }).catch(() => undefined)),

  addFavorite: (message) => (set((state) => ({ favorites: state.favorites.some((item) => item.id === message.id) ? state.favorites : [...state.favorites, message] })), void messageApi.favorite(message.id, true).catch((error) => set({ syncError: error instanceof Error ? error.message : "收藏失败" }))),
  removeFavorite: (messageId) => (set((state) => ({ favorites: state.favorites.filter(m => m.id !== messageId) })), void messageApi.favorite(messageId, false).catch((error) => set({ syncError: error instanceof Error ? error.message : "取消收藏失败" }))),
  
  markMessageAsRead: (sessionId, messageId, userId) =>
    set((state) => ({
      messages: {
        ...state.messages,
        [sessionId]: (state.messages[sessionId] || []).map((m) => {
          if (m.id !== messageId) return m
          
          const readBy = m.readBy || []
          if (readBy.includes(userId)) return m
          
          return { ...m, readBy: [...readBy, userId] }
        }),
      },
    })),

  toggleLikeMessage: (sessionId, messageId, userId) => {
    const currentLikes = get().messages[sessionId]?.find((message) => message.id === messageId)?.likes ?? []
    const liked = !currentLikes.includes(userId)
    set((state) => ({
      messages: {
        ...state.messages,
        [sessionId]: (state.messages[sessionId] || []).map((message) => message.id === messageId
          ? { ...message, likes: liked ? [...new Set([...(message.likes ?? []), userId])] : (message.likes ?? []).filter((id) => id !== userId) }
          : message),
      },
    }))
    void messageApi.like(messageId, liked).then((updated) => get().updateMessage(sessionId, messageId, mapServerMessage(updated))).catch((error) => {
      get().updateMessage(sessionId, messageId, { likes: currentLikes })
      set({ syncError: error instanceof Error ? error.message : "点赞失败" })
    })
  },
}))
