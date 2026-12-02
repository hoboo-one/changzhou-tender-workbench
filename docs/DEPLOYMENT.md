# 部署与数据库迁移

## 扣子开发环境

1. 打开项目的「数据库 → 开发环境 → SQL 查询」，运行 [数据库初始化脚本](../database/bootstrap.sql)。脚本用于按当前结构建表，已有表的字段变更需要按版本迁移。
2. 在「环境变量 → 开发环境」设置 `WORKBENCH_ADMIN_PASSWORD`，至少 10 位。数据库连接配置由平台注入。
3. 重启预览服务，以 `admin` 登录。预览内嵌窗口遇到浏览器会话限制时，从预览工具栏在新标签页打开。
4. 核对台账、详情和来源链接。开发环境验证完成后，再发布生产站。

## 环境变量

| 变量 | 用途 |
| --- | --- |
| `WORKBENCH_ADMIN_PASSWORD` | 服务端管理员密码。更换后重启服务，下一次登录会对齐账号并更新会话。 |
| `COZE_SUPABASE_URL` | Supabase 项目 URL，由扣子提供或在自托管环境设置。 |
| `COZE_SUPABASE_ANON_KEY` | Supabase anon key，由扣子提供或在自托管环境设置。 |
| `COZE_SUPABASE_SERVICE_ROLE_KEY` | 服务端访问工作台表所需的 service role key。 |
| `COZE_INTEGRATION_BASE_URL`、`COZE_API_TOKEN` | 扣子 SDK 集成配置，用于联网检索与核验。扣子内通常由平台提供。 |
| `DEADLINE_PAGE_FETCH_LIMIT`、`DEADLINE_BACKFILL_PER_RUN` | 每轮正文直查和截止时间回填上限，默认均为 8。 |

自托管时可参考 [环境变量模板](../.env.example)。密码和密钥由服务端保管。扣子项目优先在平台设置管理员密码，删除项目内 `.env.local` 里同名的旧配置，避免它覆盖平台配置。

## 旧库数据迁移

1. 从旧库备份 `projects`、`project_changes` 和 `project_docs`，分别记录导出行数。
2. 在新环境完成建表，先导入 `projects`，再导入变更和资料。保留原有 `id` 和 `project_id`。
3. 对照导入行数，检查变更和资料是否都能关联到对应标段。抽查原文、截止时间、公告变更和资料链接。
4. 服务启动后会清理越界条目、合并重复标段并开始采集。迁移核对时分别记录导入完成和服务启动后的数量。

账号通过目标环境的配置初始化。旧会话和旧密码由原环境管理。

## 首次发布与回归

开发库和生产库各自独立。首次发布时，可按需要在扣子「更多配置 → 数据库」启用同步开发数据。后续发布通常只同步结构，存量数据应在生产环境单独核对和迁移。上线后检查登录、刷新后的会话、台账数量、来源跳转和最近采集记录。[扣子网页应用部署说明](https://docs.coze.cn/guides_deploy_vibe_web)
