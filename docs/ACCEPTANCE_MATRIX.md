# 双清单验收矩阵

本矩阵以 `PROJECT_IMPLEMENTATION_BASELINE.md` 的 F01～F15、A01～A09 为双清单编号。每行均给出入口、接口/事件、数据实体、验收步骤和预期结果。批次 A～C 已完成的结果保留为“已通过”；批次 D 仍须执行最终发布门禁后才能将总状态标记为完成。

状态说明：`已通过` 表示已有自动或人工记录；`待D终验` 表示功能曾通过但仍需任务 28 全量复核。

## Web 用户端 F01～F15

| 编号 | 原始要求 | Web入口 | API/事件 | 数据实体 | 测试步骤 | 预期结果 | 自动/手工 | 实际结果 | 状态 | 备注 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F01 | 会话列表、搜索/新建入口、摘要/时间/在线、未读/99+/免打扰、置顶/删除、多端状态、响应式和主题 | `/chat` | `GET /conversations`、会话设置、`message.created`、`presence.updated` | Conversation、ConversationSetting、Receipt、User | 双账号发消息，验证未读/已读；设置置顶和免打扰；缩窄窗口、切换主题 | 自己消息不增未读；免打扰灰点一致；列表实时排序且布局不遮挡 | 服务端+人工 | 批次 A 定向修复及 Web 人工验收通过 | 通过 | 99+ 用边界数据验证 |
| F02 | 单聊全消息类型、状态/已读、复制/撤回/编辑/引用/收藏/点赞/转发、@、焚毁、截屏和草稿 | `/chat/:id` | 消息 REST、`message.*`、`typing.*`、截屏接口 | Message、Receipt、Reaction、Favorite、MessageEdit | 林晓/陈宇双浏览器发送消息并逐项执行消息菜单 | 内容实时同步，权限和时间窗正确，引用/收藏来源清晰，点赞明显 | 服务端+E2E+人工 | 批次 A 人工回归通过；D 新增登录到发消息 E2E | 通过 | 音视频入口不等同 WebRTC 通话 |
| F03 | 群资料、成员昵称、@、多人输入、非好友申请、失败重发、已读成员和置顶公告 | `/chat/:groupId` | 群/消息 API、`message.created`、`typing.updated` | Group、GroupMember、Announcement、Receipt | 三账号进入种子群，发送@和公告，查看已读人员 | 人数/在线正确，公告和系统消息实时显示，已读列表按账号区分 | 服务端+人工 | 批次 A/C 定向验收通过 | 通过 | — |
| F04 | 图片全屏、缩放/切换/缩略图、下载/转发/收藏/OCR、裁剪/旋转/文字/滤镜/涂鸦/撤销、原图和重试 | 聊天图片消息/预览弹窗 | 文件上传、访问票据、OCR、消息发送 | FileAsset、FileTransfer、Message | 上传图片，打开编辑器和预览器，执行编辑、下载、转发和 OCR | 编辑结果可发送，预览可切换，下载/收藏/转发成功，失败可重试 | 接口+人工 | 批次 B 人工验收通过 | 通过 | 浏览器下载等价“保存到相册” |
| F05 | 文件消息/管理、预览、搜索筛选、来源、多选操作、最近文件、分片续传 | `/files`、聊天文件消息 | `/files`、`/uploads`、preview/download | FileAsset、UploadSession、UploadChunk、FileTransfer | 上传图片/视频/音频/文档，筛选、预览、下载、删除和断点恢复 | 类型与来源正确；受权资源可访问；视频可播放；删除遵循引用规则 | 服务端+接口+人工 | 批次 B/C 复验通过 | 通过 | Office 使用下载/打开提示 |
| F06 | 群资料、二维码、成员管理、公告/昵称、会话设置、记录搜索、清空、投诉、退出/解散/转让 | `/chat/settings/:id` | `/groups/:id` 及成员/公告/搜索/投诉接口 | Group、GroupMember、Announcement、ConversationSetting | 群主修改资料和昵称，添加/删除成员，搜索、清空、转让 | 刷新前后数据一致；被移除成员不可访问；操作实时同步 | 服务端+人工 | 批次 A/C 定向验收通过；§11.15 已移除无扫码闭环的群二维码入口 | 通过 | 服务端保留群号与 `qrPayload`；群设置不提供二维码界面 |
| F07 | 单聊资料、来源、创建群/消息/通话、记录搜索、置顶/免打扰、通知、清空、投诉/黑名单/删除 | 用户名片和聊天设置 | 联系人、会话设置、投诉接口 | Contact、Blacklist、ConversationSetting | 打开好友资料，操作备注/关注/黑名单/删除及会话设置 | 好友状态和入口随操作更新；无权会话不可读取 | 服务端+人工 | 批次 A 人工验收通过 | 通过 | 音视频仅能力入口 |
| F08 | 组织/联系人双模式、企业部门成员、面包屑、广播/收藏、索引、官方/机器人、最近/我的部门/关注、搜索和深色 | `/contact`、`/contact/organization/:id` | `/organization/*`、`/contacts`、presence | Enterprise、Department、DepartmentMember、Contact | 展开公司与多级部门，搜索成员；点击根节点和子部门 | 根节点聚合全部下属成员且去重；子部门路径、职位、在线正确 | 服务端+E2E+人工 | R-C-02/R-C-10 通过 | 通过 | — |
| F09 | 新朋友/记录、接受拒绝备注、扫码/导入/手机号搜索、状态和删除记录 | `/contact/new` | friend-request 与 contact API | FriendRequest、Contact | 两账号申请，接受/拒绝，检查重复申请和状态 | 双向关系一致，状态可追溯，越权处理被拒绝 | 服务端+人工 | 批次 A/C 验收通过 | 通过 | 扫码/系统通讯录按 Web 等价实现 |
| F10 | 名片资料、群昵称/入群信息、来源、消息/通话/加好友、备注/删除/黑名单/投诉、分享收藏 | `/contact/profile/:id` | organization user、contact/group relation API | User、Contact、GroupMember、Complaint | 从组织、群成员和联系人分别打开名片并执行可用操作 | 不同关系显示正确按钮；不存在 ID 有友好错误，不出现 `/profile/` 空 ID | 服务端+人工 | 批次 A 修复后通过 | 通过 | 分享二维码为浏览器弹窗 |
| F11 | 联系人/群/消息/文件搜索、高亮分类、跳转、历史/清除、骨架/空状态/建议/更多、语音入口 | `/search` | `GET /search` | User、Department、Group、Message、FileAsset | 搜索共同关键词并逐类跳转，再清除历史和验证空结果 | 权限过滤，无跨企业/无权消息，跳转定位正确 | 服务端+人工 | 批次 B 验收通过 | 通过 | 语音为浏览器能力入口 |
| F12 | 通知总开关、详情/声音/震动、@/草稿、截屏/撤回、免打扰时段 | `/settings/notification` | settings API、浏览器 Notification/Vibration | UserSetting、ConversationSetting | 修改开关和时间段，重登并触发消息/撤回 | 服务端持久化，免打扰时段不弹详情，支持环境调用浏览器能力 | 服务端+人工 | 批次 B 验收通过 | 通过 | 浏览器权限/兼容限制见 KNOWN_LIMITATIONS |
| F13 | 主题/语言/字体、背景、缓存、迁移入口、版本/协议/隐私/更新、退出 | `/settings`、`/terms`、`/privacy` | settings、system API | UserSetting、SystemSetting、ReleaseVersion | 修改外观和发送偏好，清缓存，查看协议并退出重登 | 设置持久，主题字体即时生效，退出清除 Token | Web test+人工 | 批次 B/C 验收通过 | 通过 | 开机启动/跨实例迁移为 Web 限制 |
| F14 | 品牌登录、手机号/验证码/密码、SSO/WebAuthn、协议、错误/倒计时/加载、首次引导 | `/auth/login`、`/auth/startup` | `/auth/*` | User、Device、SessionToken、VerificationCode | 密码和验证码登录；错密、未勾协议、设备上限和刷新恢复 | 错误可读；验证码倒计时；设备策略生效；首次状态正确 | 服务端+E2E+人工 | 认证 9/9 与人工验收通过 | 通过 | SSO/WebAuthn 为明确能力入口 |
| F15 | 颜色/字体/图标、基础控件、状态组件、消息/导航/列表、弹窗/Toast/骨架/进度/空状态及变体 | 全站 | 前端组件，无独立 API | Design tokens | 浅/深主题、桌面/窄屏遍历主要页面及加载/空/错误状态 | 无遮挡乱码，交互状态一致，键盘焦点可见 | Web test+人工 | 批次 B/C 布局验收通过 | 通过 | — |

## 后台管理端 A01～A09

| 编号 | 原始要求 | 后台入口 | API/事件 | 数据实体 | 测试步骤 | 预期结果 | 自动/手工 | 实际结果 | 状态 | 备注 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A01 | 人员/在线/活跃、会话/消息类型、申请/风险、存储/服务和增长趋势 | `/admin` | `GET /admin/dashboard` | User、Conversation、Message、RiskEvent、FileAsset | 对照数据库数量，检查连续 14 日趋势和中文状态 | 汇总准确、日期连续不重复、空数据不报错 | 服务端+接口+人工 | R-C-01 通过 | 通过 | — |
| A02 | 企业/部门 CRUD 排序、成员新增导入/冻结禁用恢复、资料/权限、设备和多端 | `/admin/organization` | `/admin/enterprise`、departments、users、devices | Enterprise、Department、User、DepartmentMember、Device | 建多级部门，导入/新增成员，改企业名、状态和设备限制 | 根节点同步企业名；人数含下级；循环层级被拒；策略即时生效 | 服务端+接口+E2E+人工 | R-C-02/07/09/10 通过 | 通过 | CSV 使用 UTF-8 模板 |
| A03 | 申请留存、代处理、好友/来源、黑名单解除、清理修复、互加策略 | `/admin/contacts` | `/admin/friend-requests`、relations、policy | FriendRequest、Contact、Blacklist、SystemSetting | 筛选并代处理，修改策略，修复双向关系 | 双方关系一致，原因和审计完整，禁用策略生效 | 服务端+接口+人工 | 批次 C 验收通过 | 通过 | — |
| A04 | 群列表/群主/成员/在线、建群限制、成员管理、转让/解散、公告 | `/admin/groups` | `/admin/groups/*`、`message.created`、`sync.required` | Group、GroupMember、Announcement、Message | 发布公告、添加未入群成员、移除、转让和解散 | 候选范围正确；成员实时收到公告；治理均需原因 | 服务端+接口+E2E+人工 | R-C-03/R-C-11 通过 | 通过 | — |
| A05 | 全类型查询、撤回/编辑历史、焚毁/截屏、敏感词、转发/输入策略；正文仅安全审计可见 | `/admin/messages` | admin messages/risks/words/system API | Message、MessageEdit、RiskEvent、SensitiveWord、AuditLog | 不同角色查询正文，新增敏感词、处置风险、管理员撤回 | 权限隔离；字段中文；原因必填；查看和写操作有审计 | 服务端+接口+人工 | R-C-04/05 通过 | 通过 | — |
| A06 | 资源库、格式/大小/原图、统计/清理、编辑下载日志、断点和速度 | `/admin/files`、`/admin/system` | admin files、tickets、system settings | FileAsset、FileTransfer、UploadSession、SystemSetting | 筛选资源、预览/下载、有无引用处置，修改上传策略 | 引用冲突阻止误删；无引用可带原因处置；新上传受策略限制 | 服务端+接口+人工 | R-C-06 与批次 B 视频复验通过 | 通过 | — |
| A07 | 应用增删改、启停排序、OA等入口、部门/角色/成员范围、模板和域名校验 | `/admin/workbench`、Web `/workspace` | admin workbench、`GET /workbench` | WorkspaceApp、WorkspaceScope | 新增站内/HTTPS 应用，改变范围/顺序/启停后用不同账号查看 | 危险协议被拒；Web 只显示有权且顺序正确的应用 | 接口+人工 | 批次 C 验收通过 | 通过 | — |
| A08 | 品牌/引导/主题/语言、Web版本/刷新更新、协议隐私、权限和操作日志 | `/admin/system` | system、release、roles API | SystemSetting、ReleaseVersion、AdminRole、AuditLog | 修改企业名/协议/版本和策略，返回 Web 验证 | 配置即时可见且持久；唯一根部门同步；日志可追溯 | 服务端+接口+人工 | R-C-07/09 通过 | 通过 | — |
| A09 | 超级/运营/审计/只读四角色，菜单、操作和数据范围权限 | `/admin/*` | `/auth/admin-session`、roles、所有后台 RBAC | AdminRole、AdminRolePermission、UserAdminRole | 四账号依次登录，核对菜单并直接请求无权接口 | 菜单中文且仅显示授权项；越权接口 403；权限重登生效 | Web test+接口+E2E+人工 | R-C-08 与后台 26/26 通过 | 通过 | 正文权限重点使用安全审计账号 |

## 浏览器适配结论

保存到相册采用浏览器下载；系统通讯录采用 CSV/文件导入和手机号搜索；Face ID/指纹采用 WebAuthn 能力入口；企业登录采用 SSO 能力入口；震动和通知分别使用浏览器 Vibration/Notification API；音视频通话保留入口但未接 WebRTC。详细限制见 `KNOWN_LIMITATIONS.md`。

## 最终回填

**批次 D 终验（测试 Agent + 用户，2026-08-20）**：Lint 通过、Build 通过（Web+Server）、Web 测试 4/4、服务端测试 48/48（含数据库重启持久化用例）、E2E 连续两次 3/3 通过（独立 e2e.db，开发库内容不变）、`npm run verify` 全链路通过；双浏览器实时消息、服务重启持久化、文件媒体、四类管理员权限、后台公告同步、10～15 分钟演示等人工验收全部通过；仓库清洁度确认无 `.env`/Token/数据库/上传内容/测试报告/录像进入提交范围。

**F01～F15 与 A01～A09 全部“待D终验”已据实更新为“通过”**，无缺号、无空入口、无空测试结果。批次 D 与整个项目验收完成，可以提交。
