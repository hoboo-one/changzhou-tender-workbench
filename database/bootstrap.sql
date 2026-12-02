-- Step 1: Run in the new Coze project database.
-- The backend needs the platform's service-role credentials for these tables.
BEGIN;

CREATE TABLE IF NOT EXISTS public."project_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	"announced_at" date,
	"source_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."project_docs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"access" text DEFAULT 'public' NOT NULL,
	"url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"archive_no" text NOT NULL,
	"tender_no" text,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"district" text NOT NULL,
	"purchaser" text DEFAULT '' NOT NULL,
	"agency" text DEFAULT '' NOT NULL,
	"budget" numeric,
	"bid_deadline" timestamp with time zone,
	"publish_date" date,
	"source_name" text DEFAULT '' NOT NULL,
	"source_url" text DEFAULT '' NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"stage" text DEFAULT 'tender' NOT NULL,
	"verify_state" text DEFAULT 'unverified' NOT NULL,
	"verify_note" text DEFAULT '' NOT NULL,
	"last_verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."search_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"keyword" text DEFAULT '' NOT NULL,
	"filters" jsonb,
	"local_hits" integer DEFAULT 0 NOT NULL,
	"web_used" boolean DEFAULT false NOT NULL,
	"web_hits" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."sync_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" text NOT NULL,
	"status" text NOT NULL,
	"found" integer DEFAULT 0 NOT NULL,
	"created" integer DEFAULT 0 NOT NULL,
	"updated" integer DEFAULT 0 NOT NULL,
	"failed" integer DEFAULT 0 NOT NULL,
	"filtered" integer DEFAULT 0 NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"payload" jsonb,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);

CREATE TABLE IF NOT EXISTS public."work_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."work_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"display_name" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "project_changes_project_idx" ON public."project_changes" USING btree ("project_id");
CREATE INDEX IF NOT EXISTS "project_docs_project_idx" ON public."project_docs" USING btree ("project_id");
CREATE UNIQUE INDEX IF NOT EXISTS "projects_archive_no_key" ON public."projects" USING btree ("archive_no");
CREATE INDEX IF NOT EXISTS "projects_category_idx" ON public."projects" USING btree ("category");
CREATE INDEX IF NOT EXISTS "projects_district_idx" ON public."projects" USING btree ("district");
CREATE INDEX IF NOT EXISTS "projects_deadline_idx" ON public."projects" USING btree ("bid_deadline");
CREATE INDEX IF NOT EXISTS "search_logs_created_idx" ON public."search_logs" USING btree ("created_at");
CREATE INDEX IF NOT EXISTS "sync_runs_started_idx" ON public."sync_runs" USING btree ("started_at");
CREATE UNIQUE INDEX IF NOT EXISTS "work_sessions_token_key" ON public."work_sessions" USING btree ("token");
CREATE INDEX IF NOT EXISTS "work_sessions_user_idx" ON public."work_sessions" USING btree ("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "work_users_username_key" ON public."work_users" USING btree ("username");

ALTER TABLE public."project_changes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."project_docs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."projects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."search_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."sync_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."work_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."work_users" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public."project_changes", public."project_docs", public."projects", public."search_logs", public."sync_runs", public."work_sessions", public."work_users" FROM PUBLIC;
DO $permissions$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE public."project_changes", public."project_docs", public."projects", public."search_logs", public."sync_runs", public."work_sessions", public."work_users" FROM anon;
    END IF;
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON TABLE public."project_changes", public."project_docs", public."projects", public."search_logs", public."sync_runs", public."work_sessions", public."work_users" FROM authenticated;
    END IF;
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'service_role') THEN
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."project_changes", public."project_docs", public."projects", public."search_logs", public."sync_runs", public."work_sessions", public."work_users" TO service_role;
    END IF;
END
$permissions$;

COMMIT;
