# Enterprise IM Platform

一个面向企业内部协作场景的全栈即时通信与管理平台，包含 Web 用户端、REST/Socket.IO 服务端和企业管理后台。

项目以真实业务闭环为目标：用户可以登录、浏览组织架构、管理联系人、进行单聊和群聊、发送富媒体与文件、检索消息并配置个人偏好；管理员可以治理企业组织、好友关系、群聊、消息内容、文件资源、工作台应用、系统策略和角色权限。

> 这是一个完整的实习项目交付成果。功能依据用户端功能清单与后台管理清单实现，并建立了 F01～F15、A01～A09 的逐项验收矩阵。

## 项目状态

| 项目 | 验收结果 |
| --- | --- |
| ESLint | 通过 |
| Web + Server 构建 | 通过 |
| Web 单元测试 | 4/4 通过 |
| 服务端集成测试 | 48/48 通过 |
| Playwright E2E | 3/3 连续两轮通过 |
| Web 功能 F01～F15 | 全部通过 |
| 后台功能 A01～A09 | 全部通过 |

详细证据见 [双清单验收矩阵](docs/ACCEPTANCE_MATRIX.md) 和 [测试与验收交接](docs/TEST_AND_ACCEPTANCE_HANDOFF.md)。

## 核心功能

### Web 用户端

- 密码与验证码登录、Token 刷新、设备数量限制、首次登录与协议确认
- 会话列表、未读数、免打扰、置顶、草稿、在线状态和实时摘要更新
- 单聊与群聊、输入状态、消息送达/已读、群公告和成员管理
- 文本、Emoji、图片、语音、视频、文件和联系人名片消息
- 引用、编辑、撤回、收藏、点赞、逐条/合并转发和阅后即焚
- 组织架构、部门树、企业成员、联系人、新朋友、黑名单与特别关注
- 图片编辑、音视频播放、PDF 预览、文件下载与文件管理
- 联系人、群聊、消息和文件的全局搜索及权限过滤
- 通知、主题、字体、聊天背景、缓存、协议和隐私设置
- 基于部门、角色与成员可见范围的企业工作台

### 企业管理后台

- 企业人数、在线状态、会话、消息、风险、存储和趋势数据大盘
- 企业信息、递归部门、成员资料、CSV 导入、冻结/恢复和设备策略
- 好友申请代处理、关系修复、黑名单和企业互加策略
- 群成员、群主转让、群解散和公告实时推送
- 消息审计、编辑历史、管理员撤回、敏感词与风险处置
- 文件资源检索、访问、引用保护和带原因处置
- 工作台应用新增、启停、排序和可见范围配置
- 企业品牌、协议、版本、文件/群策略与系统设置
- 超级管理员、运营管理员、安全审计员和只读运维员四类 RBAC
- 对关键写操作记录操作者、原因、资源、请求 ID 和变更前后内容

## 技术栈

| 层级 | 技术 |
| --- | --- |
| Web 与后台 | React 19、TypeScript、Vite、React Router、Zustand |
| UI | Tailwind CSS、Radix UI、Lucide React |
| 服务端 | Node.js、Express 5、Socket.IO、Zod |
| 数据层 | Prisma 7、SQLite、better-sqlite3 adapter |
| 认证与安全 | JWT Access/Refresh Token、bcrypt、RBAC、请求审计 |
| 测试 | Vitest、Supertest、Playwright |

## 系统架构

```mermaid
flowchart LR
    U[Web 用户端] -->|REST /api/v1| API[Express API]
    A[管理后台] -->|REST /api/v1/admin| API
    U <-->|Socket.IO| RT[实时事件层]
    API --> S[领域服务]
    RT --> S
    S --> P[Prisma ORM]
    P --> DB[(SQLite)]
    S --> FS[本地文件存储]
    API --> AUDIT[审计与 RBAC]
```

REST 负责鉴权、校验与持久化，Socket.IO 负责消息、已读、输入状态、在线状态和后台同步通知。客户端断线重连后会重新拉取 REST 数据恢复一致状态。

## 项目结构

```text
enterprise-im-platform/
├─ src/                    # Web 用户端、状态管理、API 客户端和共享 UI
├─ src-admin/              # 后台路由、布局、权限菜单和治理页面
├─ server/
│  ├─ src/                 # Express、Socket.IO、中间件和领域模块
│  ├─ prisma/              # Schema、迁移和演示种子数据
│  └─ tests/               # 服务端集成测试
├─ shared/                 # 前后端共享 DTO、权限码和错误契约
├─ e2e/                    # Playwright 用户、后台和越权测试
├─ docs/                   # 架构、API、验收、演示和交付资料
├─ playwright.config.ts
├─ vite.config.ts
└─ package.json
```

## 环境要求

- Node.js `20.19+`，推荐 Node.js 22 LTS
- npm `10+`
- Windows、macOS 或 Linux
- E2E：Windows 默认使用系统 Microsoft Edge；其他系统可安装 Playwright Chromium

检查版本：

```bash
node --version
npm --version
```

## 快速开始

### 1. 克隆项目

```bash
git clone https://github.com/chunyiiiiii/enterprise-im-platform.git
cd enterprise-im-platform
```

### 2. 创建本地环境文件

Windows PowerShell：

```powershell
Copy-Item .env.example .env
```

macOS/Linux：

```bash
cp .env.example .env
```

### 3. 安装、迁移并写入演示数据

```bash
npm run setup
```

> `setup` 会安装根目录和 `server` 依赖，然后重置本地开发数据库并写入演示种子。已有本地数据会被清空，请勿在需要保留数据时执行。

### 4. 启动 Web 与服务端

```bash
npm run dev
```

| 服务 | 地址 |
| --- | --- |
| Web 用户端 | http://127.0.0.1:5173 |
| 管理后台 | http://127.0.0.1:5173/admin/login |
| 服务端健康检查 | http://127.0.0.1:3000/api/v1/health |

健康接口中的 `status` 和 `database` 均应为 `ok`。

## 演示账号

### 普通用户

| 用户 | 账号 | 密码 | 用途 |
| --- | --- | --- | --- |
| 林晓 | `user@im.local` | `User123!` | 主演示账号、种子群群主 |
| 陈宇 | `bob@im.local` | `User123!` | 双浏览器实时消息和已读测试 |
| 周晴 | `carol@im.local` | `User123!` | 群成员及组织成员测试 |

### 管理员

管理员密码均为 `Admin123!`。

| 角色 | 账号 | 权限特点 |
| --- | --- | --- |
| 超级管理员 | `superadmin@im.local` | 全部后台功能 |
| 企业运营管理员 | `operation@im.local` | 组织、联系人、群与工作台治理 |
| 安全审计管理员 | `security@im.local` | 消息正文、敏感词、风险和审计 |
| 只读运维管理员 | `readonly@im.local` | 只读菜单，写接口返回 403 |

更多说明见 [测试账号文档](docs/TEST_ACCOUNTS.md)。这些账号和密码仅供本地演示，禁止用于生产环境。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run setup` | 安装依赖、重置数据库、执行迁移并写入种子 |
| `npm run dev` | 同时启动 Web 和服务端 |
| `npm run dev:web` | 仅启动 Vite Web |
| `npm run dev:server` | 仅启动服务端监听编译 |
| `npm run build` | 构建 Web 和服务端 |
| `npm run lint` | 执行 ESLint |
| `npm test` | 执行 Web Vitest |
| `npm run test:server` | 执行服务端 Vitest/Supertest |
| `npm run test:e2e` | 使用独立 `e2e.db` 执行 Playwright |
| `npm run verify` | 依次执行 Lint、Build、Web、Server 和 E2E |
| `npm run db:migrate` | 创建/应用开发迁移 |
| `npm run db:seed` | 写入演示种子数据 |
| `npm run db:reset` | 清空开发数据库并重新迁移、种子 |

非 Windows 首次运行 E2E：

```bash
npx playwright install chromium
npm run test:e2e
```

可以使用 `PLAYWRIGHT_CHANNEL=chrome` 或 `PLAYWRIGHT_CHANNEL=msedge` 指定本机浏览器渠道。

## 数据库与文件

- 开发数据库：`server/dev.db`
- 自动测试数据库：`server/test.db`
- E2E 数据库：`server/e2e.db`
- 上传目录：`server/storage`
- Schema：`server/prisma/schema.prisma`
- 迁移：`server/prisma/migrations`
- 种子：`server/prisma/seed.ts`

数据库、数据库备份、上传资源和测试产物均已加入 `.gitignore`，不会进入公开仓库。

## API 与实时事件

所有 REST 接口以 `/api/v1` 开头，后台接口以 `/api/v1/admin` 开头。成功响应采用 `{ data, meta }`，错误响应采用 `{ error }`，并带有用于追踪的 `requestId`。

主要 Socket.IO 事件包括：

- `message.created`：新消息
- `message.read.updated`：已读位置变化
- `typing.updated`：输入状态
- `presence.updated`：在线状态
- `conversation.updated`：会话变化
- `sync.required`：后台治理后的客户端同步
- `session.revoked`：设备会话撤销

接口、权限和事件说明见 [API 文档](docs/API.md)，整体设计见 [架构文档](docs/ARCHITECTURE.md)。

## 测试策略

```text
Web 单元测试       → HTTP 客户端、后台菜单权限
服务端集成测试     → 认证、组织、联系人、会话、消息、群聊、文件和数据库
Playwright E2E     → 用户主链路、后台主链路、越权访问
双浏览器人工验收   → 实时消息、输入状态、已读、公告和多账号权限
```

E2E 会自动重建独立的 `server/e2e.db`，不会修改日常开发数据库。最终发布门禁：

```bash
npm run verify
```

## 安全设计

- 密码使用 bcrypt 散列保存
- Access Token + 可撤销 Refresh Token
- 设备 ID、设备数量和多端登录策略
- 用户、企业、会话、群组和文件的服务端边界校验
- 后台页面权限与服务端 RBAC 双重控制
- 消息正文仅安全审计权限可查看
- 文件预览/下载通过权限校验和短期访问票据
- 管理员敏感操作要求填写原因并写入审计日志
- 统一错误结构和请求 ID，日志不记录密码、验证码或完整 Token

## Web 平台等价实现与限制

浏览器无法完全复刻部分原生客户端能力，因此采用明确的等价方案：保存到相册对应浏览器下载；系统通讯录对应 CSV/文件导入和手机号搜索；Face ID/指纹对应 WebAuthn 能力入口；企业登录对应 SSO 能力入口；通知和震动受浏览器权限与兼容性限制。

当前交付使用 SQLite 与本地文件存储，适合课程、实习和单机演示。多实例生产部署需要更换生产数据库和对象存储，为 Socket.IO 配置共享适配器，并补充 HTTPS、备份、监控、限流和密钥管理。详见 [已知限制](docs/KNOWN_LIMITATIONS.md)。

## 演示与验收资料

- [10～15 分钟分镜演示脚本](docs/DEMO_SCRIPT.md)
- [F01～F15、A01～A09 验收矩阵](docs/ACCEPTANCE_MATRIX.md)
- [批次 D 最终验收清单](docs/BATCH_D_ACCEPTANCE.md)
- [项目实现基准](docs/PROJECT_IMPLEMENTATION_BASELINE.md)
- [测试与验收交接记录](docs/TEST_AND_ACCEPTANCE_HANDOFF.md)

## 生产部署提醒

`.env.example` 中的密钥仅为本地示例。公开部署前至少需要：

1. 生成独立且足够强的 JWT 密钥；
2. 将 `CORS_ORIGINS` 限定到正式域名；
3. 启用 HTTPS；
4. 使用生产数据库和对象存储；
5. 配置数据库、文件和审计日志备份；
6. 接入真实短信、SSO/WebAuthn、病毒扫描和监控系统；
7. 执行依赖安全审计和渗透测试。

## License

当前仓库未声明开源许可证。未经作者明确授权，不自动授予复制、修改或再发布权利。
