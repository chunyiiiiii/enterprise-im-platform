import { hash } from "bcryptjs"
import { createPrismaClient } from "../src/db.js"

const prisma = createPrismaClient()

const ids = {
  enterprise: "ent-demo",
  departments: {
    headquarters: "dept-headquarters",
    product: "dept-product",
    engineering: "dept-engineering",
    operations: "dept-operations",
  },
  users: {
    alice: "user-alice",
    bob: "user-bob",
    carol: "user-carol",
    robot: "user-robot",
    superAdmin: "user-admin-super",
    operationAdmin: "user-admin-operation",
    securityAuditor: "user-admin-security",
    readonlyOperator: "user-admin-readonly",
  },
  roles: {
    superAdmin: "role-super-admin",
    operationAdmin: "role-operation-admin",
    securityAuditor: "role-security-auditor",
    readonlyOperator: "role-readonly-operator",
  },
  conversations: {
    direct: "conversation-alice-bob",
    group: "conversation-product-group",
  },
  group: "group-product",
  files: {
    requirements: "file-requirements",
    design: "file-design",
  },
  messages: {
    directHello: "message-direct-hello",
    directReply: "message-direct-reply",
    groupWelcome: "message-group-welcome",
    groupFile: "message-group-file",
  },
} as const

const allPermissions = [
  "dashboard:read",
  "organization:read",
  "organization:write",
  "user:read",
  "user:write",
  "user:disable",
  "contact:read",
  "contact:write",
  "group:read",
  "group:write",
  "group:dissolve",
  "message:read",
  "message:audit",
  "message:recall",
  "file:read",
  "file:delete",
  "workbench:read",
  "workbench:write",
  "system:read",
  "system:write",
  "audit:read",
] as const

async function seedEnterpriseAndUsers() {
  await prisma.enterprise.deleteMany({ where: { id: ids.enterprise } })

  await prisma.enterprise.create({
    data: {
      id: ids.enterprise,
      code: "demo-im",
      name: "示例科技有限公司",
      logoUrl: "/assets/enterprise-logo.png",
    },
  })

  await prisma.department.createMany({
    data: [
      {
        id: ids.departments.headquarters,
        enterpriseId: ids.enterprise,
        name: "示例科技有限公司",
        order: 1,
      },
      {
        id: ids.departments.product,
        enterpriseId: ids.enterprise,
        parentId: ids.departments.headquarters,
        name: "产品部",
        order: 10,
      },
      {
        id: ids.departments.engineering,
        enterpriseId: ids.enterprise,
        parentId: ids.departments.headquarters,
        name: "研发部",
        order: 20,
      },
      {
        id: ids.departments.operations,
        enterpriseId: ids.enterprise,
        parentId: ids.departments.headquarters,
        name: "运营与安全部",
        order: 30,
      },
    ],
  })

  const userPasswordHash = await hash("User123!", 10)
  const adminPasswordHash = await hash("Admin123!", 10)
  await prisma.user.createMany({
    data: [
      {
        id: ids.users.alice,
        enterpriseId: ids.enterprise,
        username: "alice",
        phone: "13800001001",
        email: "user@im.local",
        passwordHash: userPasswordHash,
        name: "林晓",
        employeeNumber: "U1001",
        presence: "online",
      },
      {
        id: ids.users.bob,
        enterpriseId: ids.enterprise,
        username: "bob",
        phone: "13800001002",
        email: "bob@im.local",
        passwordHash: userPasswordHash,
        name: "陈宇",
        employeeNumber: "U1002",
        presence: "busy",
      },
      {
        id: ids.users.carol,
        enterpriseId: ids.enterprise,
        username: "carol",
        phone: "13800001003",
        email: "carol@im.local",
        passwordHash: userPasswordHash,
        name: "周晴",
        employeeNumber: "U1003",
        presence: "away",
      },
      {
        id: ids.users.robot,
        enterpriseId: ids.enterprise,
        username: "assistant-bot",
        phone: "13800001004",
        passwordHash: userPasswordHash,
        name: "企业助手",
        employeeNumber: "BOT001",
        isOfficial: true,
        isRobot: true,
      },
      {
        id: ids.users.superAdmin,
        enterpriseId: ids.enterprise,
        username: "superadmin",
        phone: "13800002001",
        email: "superadmin@im.local",
        passwordHash: adminPasswordHash,
        name: "超级管理员",
        employeeNumber: "A0001",
      },
      {
        id: ids.users.operationAdmin,
        enterpriseId: ids.enterprise,
        username: "operationadmin",
        phone: "13800002002",
        email: "operation@im.local",
        passwordHash: adminPasswordHash,
        name: "运营管理员",
        employeeNumber: "A0002",
      },
      {
        id: ids.users.securityAuditor,
        enterpriseId: ids.enterprise,
        username: "securityauditor",
        phone: "13800002003",
        email: "security@im.local",
        passwordHash: adminPasswordHash,
        name: "安全审计员",
        employeeNumber: "A0003",
      },
      {
        id: ids.users.readonlyOperator,
        enterpriseId: ids.enterprise,
        username: "readonlyoperator",
        phone: "13800002004",
        email: "readonly@im.local",
        passwordHash: adminPasswordHash,
        name: "只读运维员",
        employeeNumber: "A0004",
      },
    ],
  })

  await prisma.userProfile.createMany({
    data: [
      { userId: ids.users.alice, jobTitle: "产品经理", region: "深圳", signature: "把复杂事情做简单", shortNumber: "6001" },
      { userId: ids.users.bob, jobTitle: "高级前端工程师", region: "深圳", signature: "持续交付", shortNumber: "6002" },
      { userId: ids.users.carol, jobTitle: "后端工程师", region: "上海", signature: "可靠优先", shortNumber: "6003" },
      { userId: ids.users.robot, jobTitle: "智能机器人", signature: "随时为你服务", shortNumber: "6099" },
      { userId: ids.users.superAdmin, jobTitle: "系统负责人" },
      { userId: ids.users.operationAdmin, jobTitle: "企业运营" },
      { userId: ids.users.securityAuditor, jobTitle: "安全审计" },
      { userId: ids.users.readonlyOperator, jobTitle: "运维观察员" },
    ],
  })

  await prisma.departmentMember.createMany({
    data: [
      { departmentId: ids.departments.product, userId: ids.users.alice, jobTitle: "产品经理", isPrimary: true, isManager: true, canBroadcast: true },
      { departmentId: ids.departments.engineering, userId: ids.users.bob, jobTitle: "高级前端工程师", isPrimary: true },
      { departmentId: ids.departments.engineering, userId: ids.users.carol, jobTitle: "后端工程师", isPrimary: true },
      { departmentId: ids.departments.operations, userId: ids.users.superAdmin, jobTitle: "系统负责人", isPrimary: true, isManager: true, canBroadcast: true },
      { departmentId: ids.departments.operations, userId: ids.users.operationAdmin, jobTitle: "企业运营", isPrimary: true, canBroadcast: true },
      { departmentId: ids.departments.operations, userId: ids.users.securityAuditor, jobTitle: "安全审计", isPrimary: true },
      { departmentId: ids.departments.operations, userId: ids.users.readonlyOperator, jobTitle: "运维观察员", isPrimary: true },
    ],
  })

  const configurableUsers = Object.values(ids.users)
  await prisma.userSetting.createMany({
    data: configurableUsers.map((userId) => ({ userId })),
  })
  await prisma.notificationSetting.createMany({
    data: configurableUsers.map((userId) => ({
      userId,
      desktopNotificationsEnabled: userId === ids.users.alice,
    })),
  })

  await prisma.device.createMany({
    data: [
      { userId: ids.users.alice, deviceId: "device-alice-web", name: "林晓的浏览器", platform: "web", lastIp: "127.0.0.1", trusted: true },
      { userId: ids.users.superAdmin, deviceId: "device-admin-web", name: "管理员控制台", platform: "web", lastIp: "127.0.0.1", trusted: true },
    ],
  })
  await prisma.sessionToken.create({
    data: {
      userId: ids.users.alice,
      deviceId: "device-alice-web",
      tokenHash: "seed-refresh-token-hash-not-a-real-token",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1_000),
    },
  })
}

async function seedRelationshipsAndPermissions() {
  await prisma.friendRequest.createMany({
    data: [
      { id: "friend-request-pending", senderId: ids.users.carol, receiverId: ids.users.alice, message: "你好，我是研发部周晴", source: "organization" },
      { id: "friend-request-accepted", senderId: ids.users.bob, receiverId: ids.users.alice, message: "项目沟通", source: "group", status: "accepted", handledAt: new Date() },
    ],
  })
  await prisma.friendship.createMany({
    data: [
      { userId: ids.users.alice, friendId: ids.users.bob, alias: "陈宇-前端", tagsJson: JSON.stringify(["研发部", "项目成员"]) },
      { userId: ids.users.bob, friendId: ids.users.alice, alias: "林晓", tagsJson: JSON.stringify(["产品部"]) },
    ],
  })
  await prisma.specialFollow.create({
    data: { userId: ids.users.alice, targetId: ids.users.bob },
  })
  await prisma.blacklist.create({
    data: { userId: ids.users.alice, blockedId: ids.users.robot, reason: "演示黑名单功能" },
  })

  const roleDefinitions = [
    {
      id: ids.roles.superAdmin,
      code: "SUPER_ADMIN",
      name: "超级管理员",
      description: "拥有全部企业管理权限",
      permissions: [...allPermissions],
      userId: ids.users.superAdmin,
    },
    {
      id: ids.roles.operationAdmin,
      code: "OPERATION_ADMIN",
      name: "企业运营管理员",
      description: "管理组织、用户、好友、群和工作台",
      permissions: allPermissions.filter((permission) =>
        ["dashboard", "organization", "user", "contact", "group", "workbench"].includes(permission.split(":")[0] ?? ""),
      ),
      userId: ids.users.operationAdmin,
    },
    {
      id: ids.roles.securityAuditor,
      code: "SECURITY_AUDITOR",
      name: "安全审计管理员",
      description: "处理消息、文件、风险与审计",
      permissions: ["dashboard:read", "message:read", "message:audit", "message:recall", "file:read", "file:delete", "audit:read"],
      userId: ids.users.securityAuditor,
    },
    {
      id: ids.roles.readonlyOperator,
      code: "READONLY_OPERATOR",
      name: "只读运维管理员",
      description: "只读查看大盘和业务列表",
      permissions: ["dashboard:read", "organization:read", "user:read", "contact:read", "group:read", "file:read", "workbench:read", "system:read"],
      userId: ids.users.readonlyOperator,
    },
  ]

  for (const role of roleDefinitions) {
    await prisma.adminRole.create({
      data: {
        id: role.id,
        enterpriseId: ids.enterprise,
        code: role.code,
        name: role.name,
        description: role.description,
        permissions: {
          create: role.permissions.map((permission) => ({ permission })),
        },
        userRoles: { create: { userId: role.userId } },
      },
    })
  }
}

async function seedMessagingAndFiles() {
  const now = Date.now()
  await prisma.conversation.createMany({
    data: [
      { id: ids.conversations.direct, enterpriseId: ids.enterprise, type: "direct", sequence: 2, lastMessageAt: new Date(now - 5 * 60_000) },
      { id: ids.conversations.group, enterpriseId: ids.enterprise, type: "group", title: "产品研发协作群", sequence: 2, lastMessageAt: new Date(now - 2 * 60_000) },
    ],
  })
  await prisma.conversationMember.createMany({
    data: [
      { conversationId: ids.conversations.direct, userId: ids.users.alice, lastReadSequence: 2 },
      { conversationId: ids.conversations.direct, userId: ids.users.bob, lastReadSequence: 2 },
      { conversationId: ids.conversations.group, userId: ids.users.alice, role: "owner", lastReadSequence: 2 },
      { conversationId: ids.conversations.group, userId: ids.users.bob, lastReadSequence: 2 },
      { conversationId: ids.conversations.group, userId: ids.users.carol, lastReadSequence: 1 },
    ],
  })
  await prisma.conversationSetting.createMany({
    data: [
      { conversationId: ids.conversations.direct, userId: ids.users.alice, isPinned: true },
      { conversationId: ids.conversations.direct, userId: ids.users.bob },
      { conversationId: ids.conversations.group, userId: ids.users.alice, isSavedToContacts: true },
      { conversationId: ids.conversations.group, userId: ids.users.bob, isMuted: true },
      { conversationId: ids.conversations.group, userId: ids.users.carol },
    ],
  })

  await prisma.group.create({
    data: {
      id: ids.group,
      conversationId: ids.conversations.group,
      number: "100001",
      ownerId: ids.users.alice,
      name: "产品研发协作群",
      joinPolicy: "approval",
      members: {
        create: [
          { userId: ids.users.alice, role: "owner", alias: "林晓（产品）" },
          { userId: ids.users.bob, role: "admin", alias: "陈宇（前端）", invitedBy: ids.users.alice },
          { userId: ids.users.carol, role: "member", alias: "周晴（后端）", invitedBy: ids.users.alice },
        ],
      },
      announcements: {
        create: {
          id: "announcement-product",
          authorId: ids.users.alice,
          content: "欢迎加入产品研发协作群，请及时同步项目进展。",
          isPinned: true,
        },
      },
      operationLogs: {
        create: {
          operatorId: ids.users.alice,
          action: "group.created",
          detailJson: JSON.stringify({ source: "seed" }),
        },
      },
    },
  })

  await prisma.fileAsset.createMany({
    data: [
      {
        id: ids.files.requirements,
        ownerId: ids.users.alice,
        conversationId: ids.conversations.group,
        name: "企业IM功能清单.docx",
        storedName: "seed-requirements.docx",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        extension: "docx",
        size: 48_128,
        sha256: "seed-sha256-requirements",
        storagePath: "seed/requirements.docx",
      },
      {
        id: ids.files.design,
        ownerId: ids.users.bob,
        conversationId: ids.conversations.direct,
        name: "首页设计稿.png",
        storedName: "seed-design.png",
        mimeType: "image/png",
        extension: "png",
        size: 238_000,
        sha256: "seed-sha256-design",
        storagePath: "seed/design.png",
      },
    ],
  })

  await prisma.message.createMany({
    data: [
      { id: ids.messages.directHello, clientMessageId: "seed-direct-1", conversationId: ids.conversations.direct, senderId: ids.users.alice, sequence: 1, type: "text", content: "任务 04 的数据模型开始搭建了。", createdAt: new Date(now - 10 * 60_000) },
      { id: ids.messages.directReply, clientMessageId: "seed-direct-2", conversationId: ids.conversations.direct, senderId: ids.users.bob, sequence: 2, type: "text", content: "收到，我来配合前端联调。", createdAt: new Date(now - 5 * 60_000), editedAt: new Date(now - 4 * 60_000) },
      { id: ids.messages.groupWelcome, clientMessageId: "seed-group-1", conversationId: ids.conversations.group, senderId: ids.users.alice, sequence: 1, type: "text", content: "大家好，功能清单已经同步。", createdAt: new Date(now - 4 * 60_000) },
      { id: ids.messages.groupFile, clientMessageId: "seed-group-2", conversationId: ids.conversations.group, senderId: ids.users.alice, sequence: 2, type: "file", content: "企业IM功能清单.docx", fileId: ids.files.requirements, createdAt: new Date(now - 2 * 60_000) },
    ],
  })

  await prisma.messageReceipt.createMany({
    data: [
      { messageId: ids.messages.directHello, userId: ids.users.bob, deliveredAt: new Date(now - 9 * 60_000), readAt: new Date(now - 8 * 60_000) },
      { messageId: ids.messages.directReply, userId: ids.users.alice, deliveredAt: new Date(now - 5 * 60_000), readAt: new Date(now - 5 * 60_000) },
      { messageId: ids.messages.groupFile, userId: ids.users.bob, deliveredAt: new Date(now - 2 * 60_000), readAt: new Date(now - 60_000) },
      { messageId: ids.messages.groupFile, userId: ids.users.carol, deliveredAt: new Date(now - 2 * 60_000) },
    ],
  })
  await prisma.messageEdit.create({
    data: { messageId: ids.messages.directReply, editorId: ids.users.bob, previousContent: "收到。", newContent: "收到，我来配合前端联调。" },
  })
  await prisma.messageReaction.create({
    data: { messageId: ids.messages.groupWelcome, userId: ids.users.bob, reaction: "like" },
  })
  await prisma.messageFavorite.create({
    data: { messageId: ids.messages.groupFile, userId: ids.users.carol },
  })

  await prisma.uploadSession.create({
    data: {
      id: "upload-completed-seed",
      ownerId: ids.users.alice,
      fileAssetId: ids.files.requirements,
      fileName: "企业IM功能清单.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      fileSize: 48_128,
      chunkSize: 1_048_576,
      totalChunks: 1,
      uploadedChunksJson: "[0]",
      status: "completed",
      expiresAt: new Date(now + 24 * 60 * 60_000),
    },
  })
  await prisma.fileTransferLog.createMany({
    data: [
      { fileAssetId: ids.files.requirements, userId: ids.users.alice, action: "upload", bytes: 48_128, ip: "127.0.0.1" },
      { fileAssetId: ids.files.requirements, userId: ids.users.bob, action: "download", bytes: 48_128, ip: "127.0.0.1" },
    ],
  })
}

async function seedAdministration() {
  await prisma.workbenchApp.create({
    data: {
      id: "workbench-approval",
      enterpriseId: ids.enterprise,
      name: "审批中心",
      url: "/workbench/approvals",
      order: 10,
      configJson: JSON.stringify({ badge: true }),
      scopes: {
        create: [
          { scopeType: "department", departmentId: ids.departments.product },
          { scopeType: "role", roleCode: "OPERATION_ADMIN" },
        ],
      },
    },
  })
  await prisma.workbenchApp.create({
    data: {
      id: "workbench-calendar",
      enterpriseId: ids.enterprise,
      name: "团队日历",
      url: "/workbench/calendar",
      order: 20,
      scopes: { create: { scopeType: "all" } },
    },
  })

  await prisma.sensitiveWord.createMany({
    data: [
      { enterpriseId: ids.enterprise, word: "演示敏感词", replacement: "***", severity: "warning" },
      { enterpriseId: ids.enterprise, word: "外泄机密", severity: "critical" },
    ],
  })
  await prisma.riskEvent.create({
    data: {
      id: "risk-event-seed",
      enterpriseId: ids.enterprise,
      messageId: ids.messages.groupWelcome,
      userId: ids.users.alice,
      type: "sensitive_word",
      severity: "warning",
      detailJson: JSON.stringify({ matched: "演示敏感词", source: "seed" }),
    },
  })
  await prisma.complaint.create({
    data: {
      id: "complaint-seed",
      enterpriseId: ids.enterprise,
      reporterId: ids.users.carol,
      targetType: "message",
      targetId: ids.messages.groupWelcome,
      reason: "演示投诉流程",
      detail: "这是用于后台验收的种子投诉。",
    },
  })
  await prisma.auditLog.createMany({
    data: [
      { id: "audit-seed-login", enterpriseId: ids.enterprise, actorId: ids.users.superAdmin, action: "admin.login", resourceType: "session", requestId: "req_seed_login", result: "success", ip: "127.0.0.1" },
      { id: "audit-seed-setting", enterpriseId: ids.enterprise, actorId: ids.users.operationAdmin, action: "system.setting.update", resourceType: "systemSetting", resourceId: "setting-file-policy", reason: "初始化演示策略", requestId: "req_seed_setting", beforeJson: "{}", afterJson: JSON.stringify({ maxFileSize: 104_857_600 }), result: "success", ip: "127.0.0.1" },
    ],
  })
  await prisma.systemSetting.createMany({
    data: [
      { id: "setting-file-policy", enterpriseId: ids.enterprise, key: "file.policy", valueJson: JSON.stringify({ maxFileSize: 104_857_600, allowedExtensions: ["png", "jpg", "pdf", "docx", "xlsx", "zip"] }), description: "文件上传策略", updatedBy: ids.users.operationAdmin },
      { id: "setting-group-policy", enterpriseId: ids.enterprise, key: "group.policy", valueJson: JSON.stringify({ allowUserCreateGroup: true, maxGroupsPerUser: 20, maxGroupMembers: 500 }), description: "群聊策略", updatedBy: ids.users.operationAdmin },
      { id: "setting-legal", enterpriseId: ids.enterprise, key: "legal.documents", valueJson: JSON.stringify({ userAgreement: "示例用户协议", privacyPolicy: "示例隐私政策" }), description: "协议与隐私政策", updatedBy: ids.users.superAdmin },
    ],
  })
  await prisma.releaseVersion.createMany({
    data: [
      { enterpriseId: ids.enterprise, platform: "web", version: "0.1.0", buildNumber: 1, releaseNotes: "三天实习项目演示版本", publishedAt: new Date() },
      { enterpriseId: ids.enterprise, platform: "windows", version: "0.1.0", buildNumber: 1, downloadUrl: "/downloads/im-windows.exe", releaseNotes: "桌面端占位版本信息" },
    ],
  })

  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  await prisma.dailyMetric.createMany({
    data: Array.from({ length: 7 }, (_, index) => {
      const daysAgo = 6 - index
      const date = new Date(today)
      date.setUTCDate(date.getUTCDate() - daysAgo)
      return {
        enterpriseId: ids.enterprise,
        date,
        activeUsers: 32 + index * 4,
        newUsers: 2 + (index % 3),
        directConversations: 18 + index * 2,
        groupConversations: 5 + index,
        newGroups: index % 2,
        messages: 260 + index * 45,
        files: 8 + index * 3,
      }
    }),
  })
}

async function main() {
  await seedEnterpriseAndUsers()
  await seedRelationshipsAndPermissions()
  await seedMessagingAndFiles()
  await seedAdministration()

  const [users, departments, conversations, messages, roles] = await Promise.all([
    prisma.user.count({ where: { enterpriseId: ids.enterprise } }),
    prisma.department.count({ where: { enterpriseId: ids.enterprise } }),
    prisma.conversation.count({ where: { enterpriseId: ids.enterprise } }),
    prisma.message.count(),
    prisma.adminRole.count({ where: { enterpriseId: ids.enterprise } }),
  ])
  console.log("Seed completed", { users, departments, conversations, messages, roles })
  console.log("Demo user: user@im.local / User123!")
  console.log("Super admin: superadmin@im.local / Admin123!")
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error("Seed failed", error)
    await prisma.$disconnect()
    process.exitCode = 1
  })
