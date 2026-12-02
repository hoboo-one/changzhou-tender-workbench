# 仓库开发约定

「常州房地产招投标工作台」——公司内部员工共用，集中检索常州全市房地产相关招投标公告、跟踪变更、归档资料。

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI**: shadcn/ui（`src/components/ui`）+ Tailwind CSS 4
- **数据库**: Supabase (PostgREST) + drizzle schema（`src/storage/database`）

## 目录结构

```
├── src/
│   ├── app/
│   │   ├── login/                  登录页（页面不含任何账号口令提示与默认值）
│   │   ├── account/password/       修改登录口令（口令待轮换时强制进入）
│   │   ├── page.tsx                标段台账（搜索、筛选、排序、分页）
│   │   ├── projects/[id]/          标段详情：字段、变更记录、资料归档、核验
│   │   ├── sync/                   采集状态与手动同步
│   │   └── api/
│   │       ├── auth/{login,logout,me}/
│   │       ├── verify/             单条标段联网核验
│   │       ├── search/live/        搜索时按关键词联网补搜并归档
│   │       └── sync/               投递一轮采集（POST）/ 查任务状态（GET）
│   ├── components/
│   │   ├── workbench/              页头、列表、核验面板、同步按钮、联网补搜面板
│   │   ├── auth/                   登录表单
│   │   └── ui/                     Shadcn 组件
│   ├── data/
│   │   ├── types.ts                品类（五类）/ 区县 / 状态 / 核验状态类型
│   │   ├── platforms.ts            招标平台清单和域名反查
│   │   └── seed-projects.ts        真实公告种子库（14 个标段）
│   ├── lib/
│   │   ├── tender-search.ts        联网核验、字段抽取（截止时间、估算价）
│   │   ├── collect.ts              31 个检索式采集、标题清洗、范围过滤、双重去重、补搜
│   │   ├── auth.ts / password.ts   会话与口令（scrypt）
│   │   ├── format.ts               金额、状态、截止倒计时文案（时间格式化统一走 time.ts）
│   │   ├── time.ts                 北京时间口径：格式化 / 解析 / 日期精度约定
│   │   ├── announcement.ts         公告类型分类、官方项目编号与标段编号抽取
│   │   ├── verify-note.ts          核验结论的结构化存法（JSON 存 verify_note）
│   │   ├── title-match.ts          标题归一化与实质重合判断
│   │   └── password-policy.ts      口令最短长度等策略常量
│   ├── instrumentation.ts          进程启动后每 30 分钟跑一轮采集
│   └── storage/database/           Supabase client、schema、各表 service
├── DESIGN.md                       视觉与交互规范（改 UI 前必读）
└── package.json
```

## 包管理规范

仅允许 `pnpm`，严禁 npm / yarn。

## 数据层约定

- `projects` 一行 = 一个标段，`archive_no` 唯一；变更存 `project_changes`，资料清单存 `project_docs`。
- 状态不落库推导：`deriveStage()` 依据「公告类型 + 生效的投标截止时间 + 终态记录」推导，共 7 态：
  `tender` 招标中 / `extended` 已延期 / `closed` 已截止 / `awarded` 已中标 / `terminated` 已终止 / `plan` 招标计划 / `pending` 截止时间待确认。
  终态优先：有终止公告即 `terminated`，有中标（成交）公告即 `awarded`；**没有可确认截止时间的标段不得计入「招标中」**，一律进 `pending`。
- 首次访问时 `ensureSeedProjects()` 把种子库写入数据库，仅表为空时执行，进程内有并发锁。
- 查询统一走 `queryProjects()` / `getProjectDetail()`，组件内不得直接拼 SQL 或调 PostgREST。

## 核验与采集规则（重要）

1. **先出库内结果，再并行核验**：列表先用库内数据渲染，前端对最多 5 条、12 小时内未核验的标段并发（限 3）调用 `/api/verify` 回填状态。
2. **核验以原公告为准**：`verifyDeadline()` 用标段标题检索原公告，比对「投标/挂牌截止时间」，结论用 `encodeVerifyNote()` 以 JSON 写入 `projects.verify_note`（`reason` / `summary` / `checkedAt` / `evidenceUrl` / `fields[]`），页面用 `decodeVerifyNote()` 读回并展开「字段 / 台账值 / 原文值 / 来源链接 / 核验时间」。判定四态：
   - `consistent` 与原文一致
   - `changed` 与原文不一致（含检索到较早一轮公告的情形，提示可能已延期）
   - `unreachable` 检索不到原文或解析不出截止时间
   - `unverified` 尚未核验（库内初始值）
3. **绝不臆造**：任何字段解析不到就留空或标「未披露」，核验失败一律保持 `unreachable`，不得降级为「一致」。
4. **采集**：`COLLECT_QUERIES` 的检索式覆盖五个品类与区县变体，每式取 50 条；三阶段执行（并发检索 4 路 → 过滤去重 → 批量入库 50 条/批），一轮约 5~10 秒。检索式偶发失败（多为限流）会隔 600ms 单独补一次，仍失败才计入「失败」，并用 `describeSearchError()` 把底层报错收敛成一句可读说明（不出现 `[object Object]`）。命中常州且与业务相关的条目才入库。
   `sync_runs` 口径：`source` 存触发方式（`manual` / `schedule` / `startup`），`found` 是原始命中，`filtered` 是过滤掉的，`created` 是新增标段，`updated` 是**仅追加来源/变更**的条数；「已存在无变化」= `found - filtered - created - updated - failed`，页面按此派生，不额外落列。
5. **采集锁**：`beginSyncRun()` 先插一条 `status='running'` 记录当分布式锁，`hasRunningSyncRun()` 判断 10 分钟内是否已有在跑的轮次。多实例部署下不能用 `globalThis` 计时器做节流。
6. **入库前清洗**：`cleanTitle()` 剥离 `[常州市]`／`[报名结束]` 一类前缀后缀、「-乙方宝官网」「-采招网」「_独家项目_项目」等站点尾巴、「XXX(原标题: 真实标题)」转载壳、重复尾词、被复制一遍的标题前缀，以及搜索结果被截断时带出的省略号与「_招标详情」尾巴；`isMeaningfulTitle()` 过滤栏目页、站点索引页、企业工商信息页（启信宝/企查查）、分类信息平台房源帖（58 安居客/房天下）、政策文件、商机解读稿、只有栏目名的标题（如「招标公告/资审公告」）与不足 8 字的信息。
7. **范围限制**：`房产招租` 品类已下线（`CATEGORIES` 只剩五类），`RENT_PATTERN` 拦截招租/出租类标题；`isStaleAnnouncement()` 拦掉 24 个月前的旧公告；`isBlockedSource()` 拦掉安居客/房天下/搜狐/腾讯新闻一类非公告载体域名（清单见 `src/data/platforms.ts` 的 `BLOCKED_HOSTS`）。
8. **平台名称**。平台清单维护在 `src/data/platforms.ts`。`detectPlatform(sourceUrl, fallback)` 按域名反查平台名并写入 `source_name`。未知域名先用检索结果的站点名，再用域名。
9. **双重去重**：先按 `source_url` 去重，再按 `normalizeTitle()`（只留汉字、字母、数字）拦掉同一公告被多个镜像站收录的情况。
10. **官方编号归并**：`extractOfficialNumbers()` 从标题/摘要抽官方项目编号与标段编号。标段编号一致即视为同一标段的又一条公告，写 `project_changes` 而不新建台账；只有项目编号时，还要求采购人相同或标题有 ≥12 字实质重合，避免把同项目下不同标段并掉。编号缺失时才走下面的三要素兜底，并在详情页列出「同标段待核对」候选供人工确认。`tender_no` 存官方标段编号（启动时回填），系统档案号另存 `archive_no`。
11. **同标段合并**：招标人 + 估算价 + 投标截止三要素相同、且标题有 ≥12 字实质重合时，不新建标段，而是写一条 `project_changes`（按标题含「更正/变更」「重发/重新招标」判定 kind）。`listProjectChangeSourceUrls()` 保证同一公告不会重复写入变更。
12. **搜索即按事实检索**：`/api/search/live` 接收关键词，`collectByKeyword()` 当场联网检索并归档命中条目，前端 `LiveSearchPanel` 在有关键词时自动触发，新增条目后 `router.refresh()` 回到库内结果。列表搜索框同时匹配标段名、招标人、平台名称与公告网址。
13. **定时与手动**：`src/instrumentation.ts` 启动 15 秒后首跑、此后每 30 分钟一轮；`/api/sync` 的 POST 只负责投递任务并立即返回，GET 查任务状态与最近批次。
14. **规则变更后**：`ensureLibraryNormalized()` 在服务启动时用同一套规则回溯整理库内数据（剔除越界品类/旧公告/屏蔽站点、重写标题并合并重复、回填平台名称），进程内只跑一次且幂等；手工回溯用下方脚本。

## 时间口径（强制）

- 库里存带时区的时间点（`timestamptz`），接口与页面**一律按北京时间（`Asia/Shanghai`）**解释与展示。
- 禁止在渲染层使用 `getHours()` / `getFullYear()` 一类本地时区方法，也禁止用 `slice(0,16)` 直接截 ISO 字符串——服务器进程是 UTC、浏览器是 +08，两边会差 8 小时（历史上列表显示 14:00、详情显示 06:00 就是这个原因）。
- 统一入口 `src/lib/time.ts`：`formatBeijingDateTime` / `formatBeijingDate` / `formatBeijingDateTimeWithTz` / `beijingDateTimeIso` / `beijingDateOnlyDeadline` / `isDateOnlyDeadline`。
- 原文只给出日期时，截止时间落在当天 `23:59:59+08:00`，并由 `isDateOnlyDeadline()` 识别为「原文仅给日期」，页面上标注时刻待确认，不臆造具体时分。
- 截止时间按语义分别识别：投标/响应/挂牌/竞价截止为主口径，报名截止、样品递交、开标时间只作参考，不写入主字段。

## 安全与合规边界（不可突破）

- 只读取**公开可访问**的公告页面；不绕过原站反爬、登录、付费墙。
- 不代下载招标文件：需原站账号的资料，`project_docs.access` 标为 `login-required`，详情页提示「需在原站登录后获取」并给出原文链接。
- 登录页**不得**出现任何账号、口令提示或默认值；`src/components/auth/login-form.tsx` 的输入初始值必须为空。
- 登录表单使用 POST 提交，禁用 JavaScript 时也走同一套账号校验。密码不得写入 URL、日志或前端配置。
- 管理员口令来自服务端配置 `WORKBENCH_ADMIN_PASSWORD`（长度 ≥ 10 且不得等于已退役口令）。配置存在时它是唯一事实来源：库内哈希与之不一致即由 `ensureAdminUser()` 对齐并清空该账号全部会话。
- 新库依靠 `WORKBENCH_ADMIN_PASSWORD` 初始化。已退役口令对应的登录与会话均拒绝，管理员通过服务端配置轮换。
- 会话只保存 token 摘要。部署采用摘要的版本后，早期明文会话失效，用户重新登录即可。
- 口令以 scrypt 哈希存 `work_users`，任何页面与接口都不回显明文；`updateUserPassword()` 会删除该账号的全部旧会话。

## 常用命令

```bash
pnpm install --frozen-lockfile
pnpm exec next dev --hostname 127.0.0.1 --port 5000
pnpm ts-check
pnpm lint:build
pnpm exec tsx --test scripts/deadlines.test.ts scripts/request-origin.test.ts
```

## 项目结构与部署

- 仓库根目录包含源码、锁文件和应用级 `.coze` 配置。使用 GitHub 克隆后在这个目录执行开发命令。
- 扣子构建和运行入口见 `.coze`。开发默认端口为 5000，部署构建生成 `.next/` 和 `dist/server.js`。
- 数据库定义以 `src/storage/database/shared/schema.ts` 为准。变更表结构时，同步检查 `database/bootstrap.sql` 和部署文档。
- 部署配置与迁移见 [部署与数据库迁移](docs/DEPLOYMENT.md)。涉及直接写库的整理脚本时，先核对目标环境。
