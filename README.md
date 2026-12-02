# 常州房地产招投标工作台

面向内部团队的常州招投标台账。按标段归档公开公告，统一查询投标截止时间、公告来源、变更记录和资料入口。

## 功能

- 按关键词、品类、区域、平台和状态检索标段。品类覆盖房建、装修、配套工程、物业和土地出让。
- 按北京时间展示发布日期、投标截止和采集时间。原文只给日期时，标注具体时刻待确认。
- 根据官方标段编号归并同一标段的公告，保留更正、延期、中标和终止等变更。
- 对照公告原文核验截止时间，查看来源、差异和失败原因。资料清单保留公开链接或原站入口。
- 查看自动和手动采集记录，排查新增、去重及失败情况。

## 快速开始

项目使用 Node.js 24、pnpm 9、Next.js App Router、TypeScript 和 Supabase/PostgreSQL。

1. 在开发数据库运行 [建表脚本](database/bootstrap.sql)。
2. 复制 [.env.example](.env.example) 到 `.env.local`，在本机填写开发数据库配置和管理员密码。使用扣子编程时，按[部署指南](docs/DEPLOYMENT.md)在平台配置。
3. 安装依赖并启动本地开发服务。

   ```bash
   pnpm install --frozen-lockfile
   pnpm exec next dev --hostname 127.0.0.1 --port 5000
   ```

4. 打开 `http://localhost:5000/login`，账号为 `admin`，密码取自运行环境的 `WORKBENCH_ADMIN_PASSWORD`。部署环境使用 HTTPS。采集和联网核验还需要可用的扣子检索服务。

## 开发检查

```bash
pnpm ts-check
pnpm lint:build
pnpm lint:style
pnpm exec tsx --test scripts/deadlines.test.ts scripts/request-origin.test.ts
```

## 项目结构

| 路径 | 内容 |
| --- | --- |
| `src/app/` | 页面和 API 路由 |
| `src/components/` | 登录表单、台账和核验界面 |
| `src/lib/` | 公告采集、来源校验和截止时间解析 |
| `src/storage/database/` | 数据库结构、连接和业务查询 |
| `database/` | 空库初始化 SQL |
| `scripts/` | 构建、运维脚本和回归测试 |

## 文档

- [部署与数据库迁移](docs/DEPLOYMENT.md)
- [采集、核验与排障](docs/OPERATIONS.md)
- [发布验收清单](docs/ACCEPTANCE.md)
- [界面设计规范](DESIGN.md)
- [仓库开发约定](AGENTS.md)
