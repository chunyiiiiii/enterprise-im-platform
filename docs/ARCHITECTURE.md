# 系统架构

## 1. 总览

项目采用同仓库三层结构：React Web 用户端与后台管理端共享组件和 API 客户端；Express 提供 REST API 与 Socket.IO 实时事件；Prisma 访问 SQLite。该结构以三天可交付和本地可演示为目标，同时保留更换数据库和对象存储的边界。

```text
浏览器（Web 用户端 / 后台管理端）
          │ REST /api/v1 + Socket.IO
          ▼
Express（认证、RBAC、业务模块、审计）
          │ Prisma
          ▼
SQLite + server/storage
```

## 2. 前端

- `src/router.tsx`：用户端和后台路由入口；受保护页面统一经过 `ProtectedRoute`。
- `src/services`：统一 HTTP 客户端、Token 注入、401 清理及各领域 API。
- `src/stores`：认证、会话、消息和设置状态；服务器数据仍以 API 返回为准。
- `src-admin/admin-router.tsx`：管理员身份和细粒度权限双重守卫。
- Vite 将 `/api` 和 `/socket.io` 代理到 `127.0.0.1:3000`，生产环境可由同域反向代理替代。

## 3. 服务端

`server/src/app.ts` 负责装配中间件和模块路由。业务按领域拆分到 `server/src/modules/*`，输入由 Zod 校验，统一返回 `{ data, meta }` 或 `{ error }`。所有请求携带 `requestId`，敏感后台写操作写入审计日志。

认证采用短期 Access Token 与可撤销 Refresh Token。管理员权限由角色聚合为权限码，页面隐藏不替代服务端 `requirePermission` 校验。

## 4. 数据与一致性

- Prisma Schema 是数据结构唯一来源，迁移位于 `server/prisma/migrations`。
- 会话消息使用单调递增 `sequence` 排序；消息创建和回执在事务内完成。
- 群成员同时维护群关系与会话关系；退出或移除通过 `leftAt` 保留历史边界。
- 企业、部门、用户、角色、文件和审计记录均带企业边界。
- 开发数据库为 `server/dev.db`；E2E 使用 `server/e2e.db`，不会修改开发数据。

## 5. 实时与文件链路

浏览器使用 Access Token 建立 Socket.IO 连接，并加入用户和会话房间。REST 负责持久化，Socket 负责消息、已读、输入状态、在线状态和同步通知；断线重连后客户端重新拉取 REST 数据。

上传文件写入 `server/storage`，数据库保存元数据、引用和传输记录。预览与下载必须通过成员或管理员权限校验；媒体元素使用短期访问票据读取受保护内容。

## 6. 测试与部署边界

- `src/**/*.test.*`：Web 纯逻辑和权限菜单测试。
- `server/tests`：Express 与独立测试 SQLite 的集成测试。
- `e2e`：从空 E2E 数据库验证 Web 登录、组织、联系人、聊天及后台导航。
- `npm run verify`：Lint → Build → Web Test → Server Test → E2E。

当前为本机/单实例交付。生产化需换用生产数据库和对象存储，为 Socket.IO 增加共享适配器，并补齐 TLS、备份、监控和密钥管理。详见 [已知限制](KNOWN_LIMITATIONS.md)。
