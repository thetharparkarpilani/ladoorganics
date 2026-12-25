-- Central AI Autonomous Executor tables: SEO Blog, Social Drafts, and AI Tool Runs
-- Service-role / server-only access (RLS enabled, public access revoked).

CREATE TABLE IF NOT EXISTS public.blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 180),
  excerpt text NOT NULL DEFAULT '',
  content_md text NOT NULL DEFAULT '',
  seo_title text NOT NULL DEFAULT '',
  seo_description text NOT NULL DEFAULT '',
  faq_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  sources_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  cover_image_url text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  author_name text NOT NULL DEFAULT 'Lado Organics Farm',
  created_by text NOT NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_posts_status_published
  ON public.blog_posts (status, published_at DESC NULLS LAST);

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.blog_posts FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.social_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform text NOT NULL CHECK (platform IN ('instagram', 'facebook', 'youtube_short', 'whatsapp')),
  format text NOT NULL CHECK (format IN ('reel', 'carousel', 'post', 'story', 'status')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 180),
  caption text NOT NULL DEFAULT '',
  hashtags text NOT NULL DEFAULT '',
  media_brief text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'posted', 'rejected', 'failed')),
  external_post_id text,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_social_drafts_status_created
  ON public.social_drafts (status, created_at DESC);

ALTER TABLE public.social_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.social_drafts FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.ai_tool_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid,
  tool_name text NOT NULL,
  tier text NOT NULL CHECK (tier IN ('auto', 'approval')),
  status text NOT NULL CHECK (status IN ('completed', 'awaiting_approval', 'executed', 'rejected', 'failed')),
  prompt text NOT NULL DEFAULT '',
  input_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  output_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  citations_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  warnings_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  tokens_used integer NOT NULL DEFAULT 0 CHECK (tokens_used >= 0),
  error_message text,
  actor_email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  executed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_ai_tool_runs_created
  ON public.ai_tool_runs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_tool_runs_status
  ON public.ai_tool_runs (status, created_at DESC);

ALTER TABLE public.ai_tool_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ai_tool_runs FROM anon, authenticated;
