# 演示数据库

执行 `npm run db:reset` 会重建本地 SQLite 数据库并写入完整演示数据。

## 固定测试账号

| 角色 | 账号 | 密码 |
| --- | --- | --- |
| 普通用户 | `user@im.local` | `User123!` |
| 超级管理员 | `superadmin@im.local` | `Admin123!` |
| 企业运营管理员 | `operation@im.local` | `Admin123!` |
| 安全审计管理员 | `security@im.local` | `Admin123!` |
| 只读运维管理员 | `readonly@im.local` | `Admin123!` |

密码在数据库中只保存 bcrypt 哈希。上述账号仅用于本地演示与自动化验收。
