# REST API 与实时事件

## 1. 通用约定

- 基础路径：`/api/v1`
- 身份认证：`Authorization: Bearer <accessToken>`
- 设备标识：登录和刷新使用 `X-Device-Id`
- 成功：`{ "data": ..., "meta": { "requestId": ... } }`
- 失败：`{ "error": { "code": ..., "message": ..., "requestId": ..., "details": ... } }`
- 列表接口通常接受 `page`、`pageSize`、`keyword`；时间使用 ISO 8601。

## 2. 用户端 REST

| 领域 | 主要接口 | 说明 |
| --- | --- | --- |
| 健康 | `GET /health` | 版本和数据库状态 |
| 认证 | `GET /auth/capabilities`、`POST /auth/code/request`、`POST /auth/login/password`、`POST /auth/login/code`、`POST /auth/refresh`、`POST /auth/logout`、`GET /auth/me` | 登录、刷新、会话和能力入口 |
| 组织 | `GET /organization/enterprise`、`GET /organization/departments`、`GET /organization/departments/:id/members`、`GET /organization/search`、`GET /organization/users/:id`、`PATCH /organization/presence` | 企业树、成员、资料和在线状态 |
| 联系人 | `GET /contacts`、`GET/POST /friend-requests`、联系人备注/关注/黑名单/删除接口 | 好友关系和申请 |
| 会话 | `GET /conversations`、`POST /conversations/direct`、`GET /conversations/:id`、`PATCH /conversations/:id/settings`、删除/清空接口 | 单聊和会话设置 |
| 消息 | `GET /conversations/:id/messages`、`POST /messages`、`POST /conversations/:id/read` | 消息历史、发送、已读 |
| 消息动作 | 编辑、撤回、收藏、点赞、阅后即焚、转发、读者、截屏事件 | 均位于 `/messages` 或 `/conversations` 下 |
| 群聊 | `GET/POST /groups`、`GET/PATCH/DELETE /groups/:id`、成员/公告/转让/退出/投诉/搜索接口 | 群全生命周期 |
| 文件 | `GET/POST /files`、访问票据、预览、下载、删除、OCR、分片上传接口 | 受权限保护的资源传输 |
| 搜索 | `GET /search` | 联系人、部门、群、消息、文件聚合搜索 |
| 设置 | `GET /settings`、`PATCH /settings/notification`、`PATCH /settings/general` | 通知和通用设置 |
| 工作台 | `GET /workbench` | 按用户、部门和角色过滤应用 |

准确的字段定义以 `shared/contracts.ts`、路由 Zod Schema 和生成的响应 DTO 为准。

## 3. 后台 REST

全部以 `/api/v1/admin` 开头，并由 `requirePermission` 校验：

| 权限域 | 主要接口/页面 |
| --- | --- |
| `dashboard:read` | `GET /dashboard` 数据大盘 |
| `organization:*`、`user:*` | 企业、部门、成员、设备与状态管理 |
| `contact:*` | 好友申请、关系、黑名单和企业策略 |
| `group:*` | 群列表、成员候选、成员管理、公告、转让和解散 |
| `message:*` | 消息查询、撤回、敏感词、风险处置 |
| `file:*` | 企业资源、访问票据和带原因处置 |
| `workbench:*` | 应用新增、编辑、启停、排序和范围 |
| `system:*` | 企业系统设置、版本与角色权限 |
| `audit:read` | 审计日志与操作者/动作筛选 |

后台修改操作要求原因字段，并记录 actor、action、resource、requestId、before/after、result 和时间。

## 4. Socket.IO

连接地址与 Web 同源的 `/socket.io`，握手 `auth.token` 传 Access Token。服务端将连接加入 `user:<userId>`、`enterprise:<enterpriseId>` 和有权访问的 `conversation:<conversationId>` 房间。

| 事件 | 方向 | 用途 |
| --- | --- | --- |
| `message.send` / `message.created` | 双向 / 服务端推送 | 发送和接收消息 |
| `message.read` / `message.read.updated` | 双向 / 推送 | 已读位置和已读回执 |
| `typing.start`、`typing.stop`、`typing.updated` | 双向 / 推送 | 输入状态 |
| `presence.update`、`presence.updated` | 双向 / 推送 | 在线、忙碌、离开、离线 |
| `conversation.updated` | 服务端推送 | 会话设置、摘要和成员变化 |
| `sync.required` | 服务端推送 | 后台治理后通知客户端重新同步 |
| `session.revoked` | 服务端推送 | 设备或会话被管理员撤销 |

客户端必须处理断线重连和事件重复：消息以服务端 ID/sequence 去重，重连后通过 REST 补齐数据。

## 5. 权限与安全

不要把页面是否显示按钮当作安全边界。服务端同时校验身份、企业、会话/群成员关系、资源所有权和管理员权限。消息正文仅安全审计权限可见；文件票据短期有效；日志不得记录密码、验证码或完整 Token。
