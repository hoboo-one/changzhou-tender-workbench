import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/** 工作台账号（当前仅内置 admin 一个账号） */
export const workUsers = pgTable(
  'work_users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    username: text('username').notNull(),
    passwordHash: text('password_hash').notNull(),
    displayName: text('display_name').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('work_users_username_key').on(table.username)],
);

/** 登录会话。Cookie 持有随机 token，数据库只保存其摘要。 */
export const workSessions = pgTable(
  'work_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull(),
    token: text('token').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('work_sessions_token_key').on(table.token),
    index('work_sessions_user_idx').on(table.userId),
  ],
);

/** 标段主表：一行 = 一个可投标的标段 */
export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    archiveNo: text('archive_no').notNull(),
    tenderNo: text('tender_no'),
    title: text('title').notNull(),
    category: text('category').notNull(),
    district: text('district').notNull(),
    purchaser: text('purchaser').notNull().default(''),
    agency: text('agency').notNull().default(''),
    budget: numeric('budget'),
    bidDeadline: timestamp('bid_deadline', { withTimezone: true }),
    publishDate: date('publish_date'),
    sourceName: text('source_name').notNull().default(''),
    sourceUrl: text('source_url').notNull().default(''),
    summary: text('summary').notNull().default(''),
    stage: text('stage').notNull().default('tender'),
    verifyState: text('verify_state').notNull().default('unverified'),
    verifyNote: text('verify_note').notNull().default(''),
    lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('projects_archive_no_key').on(table.archiveNo),
    index('projects_category_idx').on(table.category),
    index('projects_district_idx').on(table.district),
    index('projects_deadline_idx').on(table.bidDeadline),
  ],
);

/** 变更记录：延期 / 更正 / 答疑 / 终止 */
export const projectChanges = pgTable(
  'project_changes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id').notNull(),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    detail: text('detail').notNull().default(''),
    announcedAt: date('announced_at'),
    sourceUrl: text('source_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('project_changes_project_idx').on(table.projectId)],
);

/** 资料清单：公告正文可公开归档，招标文件多为原站登录后获取 */
export const projectDocs = pgTable(
  'project_docs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id').notNull(),
    name: text('name').notNull(),
    kind: text('kind').notNull(),
    access: text('access').notNull().default('public'),
    url: text('url'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('project_docs_project_idx').on(table.projectId)],
);

/** 采集/同步运行记录 */
export const syncRuns = pgTable(
  'sync_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    source: text('source').notNull(),
    status: text('status').notNull(),
    found: integer('found').notNull().default(0),
    created: integer('created').notNull().default(0),
    updated: integer('updated').notNull().default(0),
    failed: integer('failed').notNull().default(0),
    filtered: integer('filtered').notNull().default(0),
    message: text('message').notNull().default(''),
    payload: jsonb('payload'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (table) => [index('sync_runs_started_idx').on(table.startedAt)],
);

/** 搜索留痕：每次检索记录是否触发联网核验，便于运营排查漏搜 */
export const searchLogs = pgTable(
  'search_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    keyword: text('keyword').notNull().default(''),
    filters: jsonb('filters'),
    localHits: integer('local_hits').notNull().default(0),
    webUsed: boolean('web_used').notNull().default(false),
    webHits: integer('web_hits').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('search_logs_created_idx').on(table.createdAt)],
);
