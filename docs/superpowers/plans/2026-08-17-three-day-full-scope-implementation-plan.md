# 三天全清单企业 IM 实施计划

> 设计依据：`docs/superpowers/specs/2026-08-17-three-day-full-scope-design.md`  
> 范围依据：`docs/PROJECT_IMPLEMENTATION_BASELINE.md`  
> 最终交付：第 3 天结束，Web 用户端、后台管理端和服务端统一验收  
> 执行原则：测试先行、小步集成、完成一项立即验收，不删除清单需求

> 分工更新（2026-08-18）：自任务 09 起，开发 Agent 只负责编写代码和维护交接记录；测试、Lint、构建、迁移部署、联调与人工验收由独立测试 Agent 按 `docs/TEST_AND_ACCEPTANCE_HANDOFF.md` 执行。

## 1. 执行约定

每个任务按以下循环完成：

1. 新增或更新对应测试；
2. 运行测试，确认测试先失败；
3. 编写满足测试的最小实现；
4. 运行模块测试；
5. 运行 TypeScript 构建和 Lint；
6. 更新需求验收矩阵；
7. 提交一个范围清晰的 Git commit。

统一验证命令在任务 01 中建立，最终应为：

```powershell
npm run dev
npm run build
npm run lint
npm run test
npm run test:server
npm run test:e2e
```

## 2. 第一天：可运行底座、身份和主数据

### 任务 01：修复现有 Web 构建基线

对应需求：F15；所有后续任务的前置条件。

状态：**已完成（2026-08-17）**。初始基线为 43 个 TypeScript 构建错误、93 个 ESLint 错误和 3 个警告；完成后 `npm run build`、`npm run lint` 均通过，7 个现有页面入口均返回成功。

修改文件：

- `src/types/index.ts`
- `src/stores/useChatStore.ts`
- `src/components/chat/ChatInput.tsx`
- `src/components/chat/MessageBubble.tsx`
- `src/components/chat/MessageTypes/CardMessage.tsx`
- `src/components/chat/MessageTypes/FileMessage.tsx`
- `src/components/common/ContactSelector.tsx`
- `src/components/common/ImageEditor.tsx`
- `src/components/common/ImageViewer.tsx`
- `src/pages/chat/ChatRoom.tsx`
- `src/pages/chat/ChatSettings.tsx`
- `src/pages/chat/SessionList.tsx`
- `src/pages/contact/NewFriends.tsx`
- `src/pages/contact/ContactList.tsx`
- `src/pages/me/Me.tsx`
- `src/pages/me/GeneralSettings.tsx`
- `src/pages/me/NotificationSettings.tsx`
- `src/pages/search/GlobalSearch.tsx`
- `src/layouts/MainLayout.tsx`
- `src/components/ui/input.tsx`
- `eslint.config.js`

步骤：

- [x] 运行 `npm run build`，保存当前错误清单；
- [x] 统一 `User`、`Group`、`Session`、`Message` 的时间和可选字段；
- [x] 把类型导入改为 `import type`；
- [x] 删除未使用导入和无效局部状态；
- [x] 修复 `ChatRoom` 的变量声明顺序和可选路由参数；
- [x] 修复名片消息属性契约；
- [x] 把渲染函数内定义的子组件移到模块级；
- [x] 确认所有现有路由可加载；
- [x] 运行 `npm run build` 和 `npm run lint`。

验收：Web 生产构建和 Lint 通过，现有页面无白屏。

建议提交：`fix: restore web build baseline`

### 任务 02：建立共享契约和前端服务层

对应需求：全部功能的类型基础。

状态：**已完成（2026-08-17）**。建立共享 DTO、统一错误、Socket.IO 事件、HTTP/Socket 单例及用户端/后台 API 门面；3 个 HTTP 客户端测试通过，Lint、生产构建和 7 个既有页面入口验证通过。

新增文件：

- `shared/contracts.ts`
- `shared/events.ts`
- `shared/errors.ts`
- `src/services/http.ts`
- `src/services/socket.ts`
- `src/services/auth-api.ts`
- `src/services/im-api.ts`
- `src/services/admin-api.ts`
- `src/types/api.ts`

修改文件：

- `package.json`
- `package-lock.json`
- `tsconfig.app.json`
- `vite.config.ts`

测试文件：

- `src/services/http.test.ts`

步骤：

- [x] 定义统一分页、成功响应和错误响应；
- [x] 定义用户、部门、联系人、会话、消息、群、文件、设置和管理 DTO；
- [x] 定义 Socket.IO 命令与事件载荷；
- [x] 编写 HTTP 客户端测试：Token、错误解析、401 清理登录状态；
- [x] 实现 `fetch` 封装；
- [x] 建立 Socket 单例、连接状态和事件订阅封装；
- [x] 配置 `@shared` 别名和 Vite `/api`、`/socket.io` 代理。

验收：前端不在页面中直接拼接 API URL；共享类型可被前后端导入。

建议提交：`feat: add shared contracts and client services`

### 任务 03：建立服务端工程和统一错误处理

对应需求：服务端基础。

状态：**已完成（2026-08-17）**。Express/TypeScript 应用工厂、HTTP/Socket.IO 启动入口、环境配置、requestId、统一响应/错误处理和健康检查已建立；服务端 4 项测试、Web 3 项测试、全仓 Lint/构建及双端联合启动验证通过。

新增文件：

- `server/package.json`
- `server/tsconfig.json`
- `server/src/app.ts`
- `server/src/index.ts`
- `server/src/config.ts`
- `server/src/http/response.ts`
- `server/src/http/errors.ts`
- `server/src/middleware/request-id.ts`
- `server/src/middleware/error-handler.ts`
- `server/src/routes/health.ts`
- `server/tests/health.test.ts`
- `server/vitest.config.ts`
- `server/package-lock.json`
- `.env.example`

修改文件：

- `package.json`
- `package-lock.json`
- `.gitignore`
- `eslint.config.js`
- `shared/events.ts`
- `shared/errors.ts`

依赖：

- 运行依赖：`express cors socket.io zod jsonwebtoken bcryptjs multer @prisma/client`；
- 开发依赖：`prisma tsx concurrently vitest supertest @types/express @types/cors @types/jsonwebtoken @types/multer @types/supertest`。

步骤：

- [x] 先写 `/api/v1/health` 测试；
- [x] 创建 Express 应用工厂，测试不监听端口；
- [x] 加入 JSON、CORS、requestId 和错误中间件；
- [x] 实现统一错误结构；
- [x] 建立 Socket.IO 服务器入口；
- [x] 增加根目录 `dev:web`、`dev:server`、`dev`、`test:server` 脚本；
- [x] 配置 `.env.example`；
- [x] 确认 `npm run dev` 可以同时启动前后端。

验收：健康检查返回版本、数据库状态字段和 requestId。

建议提交：`feat: bootstrap typed IM server`

### 任务 04：建立 Prisma 数据模型和种子数据

对应需求：F01～F14、A01～A09。

状态：**已完成（2026-08-17）**。已建立 40 个持久化实体、SQLite 初始迁移、Prisma 7 数据库适配器、固定验收账号与完整演示数据；数据库连接、唯一约束、级联行为、一键重置、前后端构建及开发环境数据库健康检查均已验证通过。

新增文件：

- `server/prisma/schema.prisma`
- `server/prisma/seed.ts`
- `server/prisma/migrations/20260817142332_init/migration.sql`
- `server/prisma/README.md`
- `server/prisma.config.ts`
- `server/src/db.ts`
- `server/tests/database.test.ts`
- `server/tests/setup.ts`

实体：

- `User`、`UserProfile`、`Device`、`SessionToken`；
- `Enterprise`、`Department`、`DepartmentMember`；
- `FriendRequest`、`Friendship`、`Blacklist`、`SpecialFollow`；
- `Conversation`、`ConversationMember`、`ConversationSetting`；
- `Message`、`MessageReceipt`、`MessageEdit`、`MessageReaction`、`MessageFavorite`；
- `Group`、`GroupMember`、`GroupAnnouncement`、`GroupOperationLog`；
- `FileAsset`、`UploadSession`、`FileTransferLog`；
- `UserSetting`、`NotificationSetting`；
- `WorkbenchApp`、`WorkbenchAppScope`；
- `AdminRole`、`AdminPermission`、`AdminUserRole`；
- `SensitiveWord`、`RiskEvent`、`Complaint`、`AuditLog`；
- `SystemSetting`、`ReleaseVersion`、`DailyMetric`。

步骤：

- [x] 先写数据库连接、唯一约束和级联行为测试；
- [x] 建立 schema 和首次 migration；
- [x] 写种子脚本：企业、部门、普通用户、四类管理员、好友、群、会话、消息、文件、工作台和统计；
- [x] 固定测试账号和密码；
- [x] 增加 `db:migrate`、`db:seed`、`db:reset` 脚本；
- [x] 验证 reset 后数据完全可重建。

验收：删除数据库文件后可用一条命令重建完整演示数据。

建议提交：`feat: define persistent IM data model`

### 任务 05：认证、会话和权限中间件

对应需求：F14、A09。

状态：**已完成（2026-08-17）**。密码与验证码登录、JWT Access Token、数据库 Refresh Token 轮换与撤销、会话恢复、四类管理员 RBAC、普通用户越权拦截、前端路由/权限守卫、首次登录引导及 SSO/WebAuthn 能力说明均已实现。

新增文件：

- `server/src/modules/auth/auth.routes.ts`
- `server/src/modules/auth/auth.service.ts`
- `server/src/modules/auth/auth.schemas.ts`
- `server/src/middleware/auth.ts`
- `server/src/middleware/rbac.ts`
- `server/tests/auth.test.ts`
- `server/prisma/migrations/20260817145841_add_auth_verification_codes/migration.sql`
- `src/components/auth/ProtectedRoute.tsx`
- `src/components/auth/PermissionGate.tsx`

修改文件：

- `src/stores/useAuthStore.ts`
- `src/pages/auth/Login.tsx`
- `src/pages/auth/Startup.tsx`
- `src/router.tsx`

测试先覆盖：

- 密码登录成功/失败；
- 验证码获取、倒计时数据和校验；
- Token 缺失、过期和刷新；
- 普通用户访问管理接口返回 403；
- 四类管理员权限差异。

实现：

- [x] `/auth/login/password`；
- [x] `/auth/code/request` 与 `/auth/login/code`；
- [x] `/auth/refresh`、`/auth/logout`、`/auth/me`；
- [x] JWT 和数据库登录会话；
- [x] 登录路由守卫和后台权限守卫；
- [x] 协议勾选、加载、错误和首次引导状态；
- [x] SSO、WebAuthn 入口返回能力状态和配置说明。

验收：刷新页面仍可恢复登录，退出后 Token 失效，权限越权被服务端拒绝。

建议提交：`feat: implement authentication and RBAC`

### 任务 06：企业、部门、成员和在线状态

对应需求：F08、A02。

状态：**已完成（2026-08-18）**。企业资料、部门树与移动防环、成员多部门/主部门、账号冻结禁用恢复、软删除、CSV 批量导入、在线状态、设备数量与多端登录策略、审计日志、Web 组织通讯录及后台组织管理页面均已实现；管理员修改后普通用户接口立即可见。

新增文件：

- `server/src/modules/organizations/organization.routes.ts`
- `server/src/modules/organizations/organization.service.ts`
- `server/src/modules/organizations/organization.schemas.ts`
- `server/tests/organizations.test.ts`
- `server/prisma/migrations/20260818092800_add_organization_member_policies/migration.sql`
- `server/prisma/migrations/20260818093000_backfill_primary_departments/migration.sql`
- `src/services/organization-api.ts`
- `src/pages/contact/OrganizationTree.tsx`
- `src/pages/contact/DepartmentDetail.tsx`

后台文件：

- `src-admin/pages/organization/OrganizationPage.tsx`
- `src-admin/components/DepartmentTree.tsx`
- `src-admin/components/MemberForm.tsx`

实现：

- [x] 企业信息读取和编辑；
- [x] 部门增删改、移动、排序和树查询；
- [x] 成员增删改、冻结、禁用、恢复和批量 CSV 导入；
- [x] 成员多部门、主部门、职位、短号和资料；
- [x] 部门可见范围和广播权限字段；
- [x] 设备数量和多端策略；
- [x] Web 组织树、面包屑、在线状态、搜索和空状态；
- [x] 后台组织管理页面。

验收：后台修改部门和成员后，普通用户通讯录立即可见。

建议提交：`feat: implement enterprise organization management`

### 任务 07：后台应用骨架与管理员导航

状态：已完成（2026-08-18）。

对应需求：A01～A09。

新增文件：

- `src-admin/AdminApp.tsx`
- `src-admin/AdminLayout.tsx`
- `src-admin/admin-router.tsx`
- `src-admin/components/AdminSidebar.tsx`
- `src-admin/components/AdminHeader.tsx`
- `src-admin/components/DataTable.tsx`
- `src-admin/components/StatCard.tsx`
- `src-admin/pages/LoginPage.tsx`
- `src-admin/pages/ForbiddenPage.tsx`
- `src-admin/styles/admin.css`

修改文件：

- `src/router.tsx`
- `src/App.tsx`

实现：

- [x] `/admin/login` 和 `/admin/*` 路由；
- [x] 管理后台独立布局；
- [x] 菜单由权限过滤；
- [x] 统一表格、筛选、分页、表单和确认弹窗；
- [x] 暗色主题；
- [x] 未授权和登录过期处理。

验收：四类管理员登录后看到不同菜单，普通用户不能进入后台。

建议提交：`feat: add admin application shell`

### 任务 08：好友、申请、备注、黑名单和关注

状态：已完成（2026-08-18）。

对应需求：F07、F08、F09、F10、A03。

新增文件：

- `server/src/modules/contacts/contact.routes.ts`
- `server/src/modules/contacts/contact.service.ts`
- `server/tests/contacts.test.ts`
- `src/services/contact-api.ts`
- `src-admin/pages/contacts/FriendRelationsPage.tsx`

修改文件：

- `src/pages/contact/ContactList.tsx`
- `src/pages/contact/NewFriends.tsx`
- `src/pages/contact/UserProfile.tsx`

测试先覆盖好友状态机、重复申请、黑名单、管理员代处理和部门内互加策略。

实现：

- [x] 好友申请、接受、拒绝、删除记录和备注；
- [x] 好友列表、字母索引、官方/机器人分类；
- [x] 用户搜索、来源、短号和资料；
- [x] 黑名单和特别关注；
- [x] 管理员代处理、关系修复和风控配置；
- [x] CSV 通讯录导入端点；
- [x] 分享二维码数据和收藏状态。

验收：普通端与后台好友关系变更双向一致并生成审计日志。

建议提交：`feat: implement contacts and friend governance`

### 任务 09：会话基础和用户级设置

对应需求：F01、F07。

新增文件：

- `server/src/modules/conversations/conversation.routes.ts`
- `server/src/modules/conversations/conversation.service.ts`
- `server/tests/conversations.test.ts`
- `src/services/conversation-api.ts`

修改文件：

- `src/pages/chat/SessionList.tsx`
- `src/stores/useChatStore.ts`
- `src/utils/date.ts`

实现：

- [ ] 单聊会话幂等创建；
- [ ] 会话列表、最后消息、未读和智能时间；
- [ ] 置顶、免打扰、草稿和用户侧删除；
- [ ] 总未读和 99+；
- [ ] 网络、连接和同步状态；
- [ ] 右键/更多菜单；
- [ ] 三栏桌面布局准备。

验收：会话设置只影响当前用户，刷新后保留。

建议提交：`feat: persist conversations and user settings`

### 第一天内部门禁

- [ ] `npm run build` 通过；
- [ ] `npm run lint` 通过；
- [ ] 服务端测试通过；
- [ ] `npm run db:reset` 成功；
- [ ] Web 用户和四类管理员均能登录；
- [ ] 后台新增部门/成员后 Web 可见；
- [ ] 好友和会话数据刷新后保留。

## 3. 第二天：实时消息、群聊、媒体和用户端全覆盖

### 任务 10：Socket.IO 连接、在线和同步

对应需求：F01～F03。

新增文件：

- `server/src/socket/authenticate.ts`
- `server/src/socket/presence.ts`
- `server/src/socket/register-events.ts`
- `server/tests/socket.test.ts`

修改文件：

- `src/services/socket.ts`
- `src/stores/useChatStore.ts`
- `src/layouts/MainLayout.tsx`

实现：

- [ ] Token 握手鉴权；
- [ ] 用户房间、会话房间和后台监控房间；
- [ ] 心跳、重连、踢下线和多端在线；
- [ ] 在线/离线和最后在线时间；
- [ ] 连接中、同步中和断网状态；
- [ ] 重连后重新拉取会话与未读。

验收：打开两个浏览器会话可以看到在线状态变化和重连恢复。

建议提交：`feat: add realtime connection and presence`

### 任务 11：文本消息、ACK、已读和输入状态

对应需求：F02、F03。

新增文件：

- `server/src/modules/messages/message.routes.ts`
- `server/src/modules/messages/message.service.ts`
- `server/src/socket/message-events.ts`
- `server/tests/messages.test.ts`

修改文件：

- `src/pages/chat/ChatRoom.tsx`
- `src/components/chat/ChatInput.tsx`
- `src/components/chat/MessageBubble.tsx`
- `src/stores/useChatStore.ts`

测试先覆盖：幂等 ID、非成员发送、历史游标、ACK、失败、已读位置和输入状态超时。

实现：

- [ ] 文本发送和服务端序列；
- [ ] 发送中、已发送、已读和失败；
- [ ] 失败重发；
- [ ] 历史消息游标分页；
- [ ] 单聊和群聊已读；
- [ ] 输入状态 8 秒过期；
- [ ] @提醒和高亮；
- [ ] 链接和手机号识别；
- [ ] 回到底部和空状态。

验收：双浏览器实时收发，重发不重复，已读状态同步。

建议提交：`feat: implement reliable realtime messaging`

### 任务 12：消息编辑、撤回、引用、收藏、点赞和转发

对应需求：F02、F03、A05。

修改/新增文件：

- `server/src/modules/messages/message-actions.routes.ts`
- `server/src/modules/messages/message-actions.service.ts`
- `server/tests/message-actions.test.ts`
- `src/components/chat/MessageBubble.tsx`
- `src/pages/chat/ChatRoom.tsx`
- `src/pages/me/Favorites.tsx`

实现：

- [ ] 3 分钟撤回和撤回记录；
- [ ] 编辑并保存编辑前后内容；
- [ ] 引用消息；
- [ ] 收藏与取消；
- [ ] 点赞列表；
- [ ] 单条、逐条和合并转发，最多 100 条；
- [ ] 阅后即焚读取与销毁记录；
- [ ] 截屏事件上报和系统消息；
- [ ] 所有动作产生审计所需数据。

验收：后台能够读取撤回和编辑留痕，普通用户只能操作有权限的消息。

建议提交：`feat: add advanced message actions`

### 任务 13：群聊生命周期和群设置

对应需求：F03、F06、A04。

新增文件：

- `server/src/modules/groups/group.routes.ts`
- `server/src/modules/groups/group.service.ts`
- `server/tests/groups.test.ts`
- `src/services/group-api.ts`

修改文件：

- `src/pages/contact/GroupList.tsx`
- `src/pages/chat/ChatSettings.tsx`
- `src/pages/chat/ChatRoom.tsx`
- `src/components/common/ContactSelector.tsx`

实现：

- [ ] 创建群、群号、头像和二维码数据；
- [ ] 成员、管理员和群主；
- [ ] 添加、移除、退出、解散和转让群主；
- [ ] 建群权限和数量限制；
- [ ] 群昵称、公告和强制置顶；
- [ ] 系统消息；
- [ ] @成员、@所有人和多人输入；
- [ ] 已读人数与成员详情；
- [ ] 搜索记录、保存通讯录和投诉。

验收：服务端拒绝越权群操作，群主未转让不能退出。

建议提交：`feat: implement complete group lifecycle`

### 任务 14：文件上传、分片状态、下载和预览

状态：**代码已完成，待批次 B 自动化与人工验收**。

对应需求：F05、A06。

新增文件：

- `server/src/modules/files/file.routes.ts`
- `server/src/modules/files/file.service.ts`
- `server/src/modules/files/upload.service.ts`
- `server/tests/files.test.ts`
- `src/services/file-api.ts`

修改文件：

- `src/components/chat/MessageTypes/FileMessage.tsx`
- `src/pages/file/FileManager.tsx`
- `src/components/chat/ChatInput.tsx`

实现：

- [ ] 普通上传和上传进度；
- [ ] 上传会话、分片记录、续传和完成；
- [ ] 文件大小、格式和速度策略；
- [ ] 文件哈希、元数据和关联消息；
- [ ] 鉴权下载和下载日志；
- [ ] 文件搜索、筛选、转发和删除；
- [ ] 图片/PDF/音视频预览；
- [ ] Office/ZIP 的安全下载提示；
- [ ] 过期清理接口和资源统计。

验收：无权限用户不能下载文件；中断后可从已记录分片继续。

建议提交：`feat: implement governed file transfers`

### 任务 15：图片查看、编辑和图片消息

状态：**代码已完成，待批次 B 自动化与人工验收**。

对应需求：F04。

修改文件：

- `src/components/common/ImageViewer.tsx`
- `src/components/common/ImageEditor.tsx`
- `src/components/chat/MessageBubble.tsx`
- `src/components/chat/ChatInput.tsx`

新增文件：

- `src/components/common/image-editor/canvas-utils.ts`
- `src/components/common/image-editor/canvas-utils.test.ts`

实现：

- [ ] 图片全屏、计数、缩放、切换和缩略图；
- [ ] 下载、转发和收藏；
- [ ] OCR 能力入口调用服务端能力接口；
- [ ] Canvas 裁剪、旋转、文字、滤镜和涂鸦；
- [ ] 撤销、原图开关和文件大小；
- [ ] 编辑结果转 Blob 后上传；
- [ ] 发送进度和失败重试；
- [ ] 1～9 图网格消息。

验收：编辑后图片真实生成新文件并作为消息发送。

建议提交：`feat: complete image viewing and editing`

### 任务 16：语音、视频、名片和合并记录消息

状态：**代码已完成，待批次 B 自动化与人工验收**。

对应需求：F02、F03、F05。

修改文件：

- `src/components/chat/MessageTypes/VoiceMessage.tsx`
- `src/components/chat/MessageTypes/CardMessage.tsx`
- `src/components/chat/MessageBubble.tsx`
- `src/components/chat/ChatInput.tsx`
- `shared/contracts.ts`

新增文件：

- `src/components/chat/MessageTypes/VideoMessage.tsx`
- `src/components/chat/MessageTypes/ForwardBundleMessage.tsx`

实现：

- [ ] MediaRecorder 录音、60 秒限制和松手发送；
- [ ] 声波/进度播放和下载进度；
- [ ] 视频上传、封面和播放器；
- [ ] 联系人选择和名片详情；
- [ ] 合并记录展开和来源显示；
- [ ] 浏览器权限拒绝和设备不支持状态。

验收：录音、视频、名片和合并转发均可持久化、重载和再次播放/打开。

建议提交：`feat: add rich message types`

### 任务 17：全局搜索和聊天记录定位

状态：**代码已完成，待批次 B 自动化与人工验收**。

对应需求：F01、F05、F06、F07、F08、F11。

新增文件：

- `server/src/modules/search/search.routes.ts`
- `server/src/modules/search/search.service.ts`
- `server/tests/search.test.ts`
- `src/services/search-api.ts`

修改文件：

- `src/pages/search/GlobalSearch.tsx`
- `src/pages/chat/ChatRoom.tsx`
- `src/pages/contact/ContactList.tsx`

实现：

- [ ] 用户、部门、职位、拼音、群、消息和文件检索；
- [ ] 权限过滤；
- [ ] 分类、数量、查看更多和匹配高亮；
- [ ] 搜索历史和清除；
- [ ] 消息定位；
- [ ] 骨架、建议词和空状态；
- [ ] 语音搜索采用 Web Speech API，提供不支持提示。

验收：用户不能通过搜索看到未加入会话的消息和文件。

建议提交：`feat: implement permission-aware global search`

### 任务 18：通知、通用设置、工作台和个人中心

状态：**代码已完成，待批次 B 自动化与人工验收**。

对应需求：F12、F13、A07、A08。

新增文件：

- `server/src/modules/settings/settings.routes.ts`
- `server/src/modules/settings/settings.service.ts`
- `server/src/modules/workbench/workbench.routes.ts`
- `server/tests/settings.test.ts`
- `src/services/settings-api.ts`
- `src/services/workbench-api.ts`

修改文件：

- `src/pages/me/NotificationSettings.tsx`
- `src/pages/me/GeneralSettings.tsx`
- `src/pages/me/Me.tsx`
- `src/pages/workspace/Workspace.tsx`
- `src/components/theme-provider.tsx`

实现：

- [ ] 通知总开关、详情、声音、震动、@提醒和草稿提醒；
- [ ] 免打扰时间和全天模式；
- [ ] 主题、语言、字体和聊天背景；
- [ ] 缓存统计、清理和迁移入口；
- [ ] 版本、协议、隐私和检查更新；
- [ ] 工作台应用、分组、排序和可见范围；
- [ ] 安全外链和第三方集成入口；
- [ ] 设置服务端同步和本地立即预览。

验收：后台变更工作台和版本配置后普通端刷新可见。

建议提交：`feat: connect settings and enterprise workbench`

### 任务 19：Web 桌面三栏、响应式和组件库收敛

状态：**代码已完成，待批次 B 自动化与人工验收**。

对应需求：F01、F15。

修改文件：

- `src/layouts/MainLayout.tsx`
- `src/index.css`
- `src/components/ui/*`
- `src/pages/chat/SessionList.tsx`
- `src/pages/chat/ChatRoom.tsx`

新增文件：

- `src/components/common/EmptyState.tsx`
- `src/components/common/ErrorState.tsx`
- `src/components/common/LoadingState.tsx`
- `src/components/common/ConnectionStatus.tsx`

实现：

- [ ] 桌面三栏和窄屏页面导航；
- [ ] 设计令牌：颜色、字体、间距、圆角和阴影；
- [ ] 统一头像、徽章、按钮、输入、弹窗、Toast 和进度；
- [ ] 浅色、深色、悬停、禁用、加载和危险状态；
- [ ] 键盘焦点和基础可访问性；
- [ ] 中文乱码和默认 Vite 品牌清理。

验收：核心页面在 1366px 和移动宽度无阻断布局问题。

建议提交：`feat: finalize responsive IM design system`

### 第二天内部门禁

- [ ] 两个浏览器可实时发送全部消息类型；
- [ ] 消息动作、群聊和文件权限测试通过；
- [ ] F01～F15 全部存在可操作路径；
- [ ] 所有关键数据刷新后保留；
- [ ] Web 构建、Lint 和服务端测试通过。

## 4. 第三天：后台全覆盖、验收和交付

### 任务 20：后台数据大盘

对应需求：A01。

新增文件：

- `server/src/modules/admin/dashboard.routes.ts`
- `server/src/modules/admin/dashboard.service.ts`
- `server/tests/admin-dashboard.test.ts`
- `src-admin/pages/dashboard/DashboardPage.tsx`
- `src-admin/components/TrendChart.tsx`

实现：

- [ ] 人数、在线、活跃、会话、消息、好友申请、风险和存储指标；
- [ ] 消息类型分布；
- [ ] 日活、消息、新用户和群增长趋势；
- [ ] 服务、数据库、Socket 和同步状态；
- [ ] 定时/请求时更新 DailyMetric；
- [ ] 加载、错误和空数据状态。

验收：用户端操作后大盘相应指标发生变化。

建议提交：`feat: add operational dashboard`

### 任务 21：后台组织、好友和群管理完善

对应需求：A02、A03、A04。

新增/修改文件：

- `src-admin/pages/organization/OrganizationPage.tsx`
- `src-admin/pages/contacts/FriendRelationsPage.tsx`
- `src-admin/pages/groups/GroupsPage.tsx`
- `src-admin/pages/groups/GroupDetailPage.tsx`
- `server/src/modules/admin/admin-organization.routes.ts`
- `server/src/modules/admin/admin-contacts.routes.ts`
- `server/src/modules/admin/admin-groups.routes.ts`
- `server/tests/admin-management.test.ts`

实现：

- [ ] 完成所有筛选、分页、编辑、批量操作和确认弹窗；
- [ ] 好友代处理、黑名单解除、关系修复和风控；
- [ ] 群成员、群主、解散、建群规则和公告置顶；
- [ ] 管理操作要求原因并生成 AuditLog；
- [ ] 按角色隐藏和拒绝敏感操作。

验收：后台操作实时影响 Web 用户端，越权操作返回 403。

建议提交：`feat: complete admin people and group management`

### 任务 22：后台消息审计、敏感词和风险中心

对应需求：A05。

新增文件：

- `server/src/modules/admin/audit.routes.ts`
- `server/src/modules/admin/risk.service.ts`
- `server/tests/admin-audit.test.ts`
- `src-admin/pages/audit/MessageAuditPage.tsx`
- `src-admin/pages/audit/RiskCenterPage.tsx`
- `src-admin/pages/audit/AuditLogsPage.tsx`

实现：

- [ ] 按会话、用户、类型、时间和关键词查消息；
- [ ] 撤回记录和原内容；
- [ ] 编辑前后对比；
- [ ] 阅后即焚销毁日志；
- [ ] 截屏事件；
- [ ] 敏感词 CRUD、启停、命中和拦截；
- [ ] 转发、外传和输入状态策略；
- [ ] 正文查看权限、二次确认和查看审计；
- [ ] 审计日志筛选和详情。

验收：安全审计员可查看，运营管理员不可查看正文；每次查看都有日志。

建议提交：`feat: add message governance and audit center`

### 任务 23：后台资源库和传输策略

对应需求：A06。

新增文件：

- `server/src/modules/admin/resources.routes.ts`
- `server/tests/admin-resources.test.ts`
- `src-admin/pages/resources/ResourcesPage.tsx`
- `src-admin/pages/resources/TransferPolicyPage.tsx`

实现：

- [ ] 图片、视频和文件列表与预览；
- [ ] 格式、大小、原图和速度配置；
- [ ] 存储分类统计；
- [ ] 过期清理预览和执行；
- [ ] 编辑、上传、下载和删除日志；
- [ ] 资源处置和原因审计。

验收：策略修改立即影响新上传，清理操作不会删除仍被消息引用的文件。

建议提交：`feat: add governed media resource library`

### 任务 24：后台工作台、系统、版本和角色管理

对应需求：A07、A08、A09。

新增文件：

- `server/src/modules/admin/workbench-admin.routes.ts`
- `server/src/modules/admin/system.routes.ts`
- `server/src/modules/admin/roles.routes.ts`
- `server/tests/admin-settings.test.ts`
- `src-admin/pages/workbench/WorkbenchAppsPage.tsx`
- `src-admin/pages/system/SystemSettingsPage.tsx`
- `src-admin/pages/system/VersionsPage.tsx`
- `src-admin/pages/security/RolesPage.tsx`

实现：

- [ ] 工作台应用 CRUD、排序、可见范围和模板；
- [ ] OA、考勤、审批和 CRM 配置；
- [ ] 外链允许域名；
- [ ] Logo、标语、引导页、主题、多语言和深色模式；
- [ ] Web 版本、强制刷新、可选更新、协议和隐私；
- [ ] 角色、权限和管理员分配；
- [ ] 配置变更日志和恢复默认。

验收：角色权限立即生效，系统配置在 Web 用户端可见。

建议提交：`feat: complete workbench system and role administration`

### 任务 25：建立双清单验收矩阵

对应需求：F01～F15、A01～A09。

新增文件：

- `docs/ACCEPTANCE_MATRIX.md`
- `docs/DEMO_SCRIPT.md`

矩阵字段：

```text
编号 | 原始要求 | Web入口 | 后台入口 | API/事件 | 数据实体
测试步骤 | 预期结果 | 自动/手工 | 实际结果 | 状态 | 备注
```

步骤：

- [ ] 将两份清单拆成原子验收项；
- [ ] 映射到 F01～F15、A01～A09；
- [ ] 为每项填写入口、接口和数据实体；
- [ ] 执行测试并填写实际结果；
- [ ] 为浏览器适配项说明等价实现；
- [ ] 编写 10～15 分钟完整演示脚本。

验收：不存在无编号、无入口或无结果的需求。

建议提交：`docs: add full requirement acceptance matrix`

### 任务 26：补齐自动化测试和回归测试

对应需求：全部。

新增文件：

- `vitest.config.ts`
- `server/vitest.config.ts`
- `e2e/auth-and-chat.spec.ts`
- `e2e/admin-management.spec.ts`
- `playwright.config.ts`

步骤：

- [ ] 执行所有已有单元和集成测试；
- [ ] 增加登录→组织→好友→会话→消息 E2E；
- [ ] 增加管理员→成员→群→审计 E2E；
- [ ] 增加重启数据库持久化检查；
- [ ] 增加未授权资源访问测试；
- [ ] 修复测试揭示的问题；
- [ ] 固化测试数据隔离和清理。

验收：核心 E2E 无随机依赖，重复运行结果一致。

建议提交：`test: cover end-to-end IM and admin flows`

### 任务 27：统一启动、README 和交付材料

新增/修改文件：

- `package.json`
- `README.md`
- `.env.example`
- `docs/ARCHITECTURE.md`
- `docs/API.md`
- `docs/TEST_ACCOUNTS.md`
- `docs/KNOWN_LIMITATIONS.md`

步骤：

- [ ] 建立 `npm run setup`：安装后迁移和种子；
- [ ] 建立 `npm run dev`：同时启动 Web 和服务端；
- [ ] 建立 `npm run verify`：构建、Lint 和测试；
- [ ] README 说明环境、启动、账号、目录和演示；
- [ ] 记录 REST、Socket 和权限模型；
- [ ] 记录浏览器客观限制的实际实现；
- [ ] 从全新数据库执行一次 setup 和演示流程。

验收：按 README 从空数据库可独立启动并完成演示。

建议提交：`docs: finalize project handoff`

### 任务 28：最终发布门禁

不得跳过：

- [ ] `npm run db:reset`；
- [ ] `npm run build`；
- [ ] `npm run lint`；
- [ ] `npm run test`；
- [ ] `npm run test:server`；
- [ ] `npm run test:e2e`；
- [ ] 用户端 F01～F15 逐项复核；
- [ ] 后台 A01～A09 逐项复核；
- [ ] 双浏览器实时消息复核；
- [ ] 四类管理员权限复核；
- [ ] 重启后的数据持久化复核；
- [ ] 查看 Git diff，确认没有密钥、数据库文件或上传文件进入提交；
- [ ] 标记验收矩阵最终结果。

只有全部门禁通过，才可以声明项目完成。

建议提交：`chore: pass final delivery gate`

## 5. 依赖关系和关键路径

```text
01 构建修复
 └─02 契约
    ├─03 服务端 ─04 数据库 ─05 认证
    │                         ├─06 组织 ─07 后台壳
    │                         ├─08 好友
    │                         └─09 会话 ─10 Socket ─11 消息
    │                                             ├─12 消息动作
    │                                             ├─13 群聊
    │                                             └─14 文件 ─15/16 富媒体
    └─────────────────────────────────────────────17 搜索
                                                  18 设置/工作台
                                                  19 UI收敛
                                                  20～24 后台
                                                  25～28 验收交付
```

关键路径是 01→02→03→04→05→09→10→11。任何非关键视觉问题不得阻塞这条链路。

## 6. 时间控制

建议每天至少四次检查：

- 开始时：确认当天任务和依赖；
- 午间：运行构建和模块测试；
- 傍晚：完成跨端联调；
- 结束前：执行当日门禁并更新验收矩阵。

如果任务超时：

1. 保留需求和外部行为；
2. 简化内部实现；
3. 复用现有组件；
4. 减少非必要抽象；
5. 立即加入针对当前阻塞的回归测试；
6. 不删除需求或用静态 Mock 冒充完成。
