-- 054: Founder Knowledge Hub — editable Notion-style docs & visual n8n-style workflow maps.
-- Mirrors migrations 049-053: strict RLS enabled, ZERO public/anon/authenticated grants.

CREATE TABLE IF NOT EXISTS public.lado_knowledge_docs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,95}$'),
  folder TEXT NOT NULL DEFAULT 'Startup & Business' CHECK (char_length(folder) BETWEEN 2 AND 60),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 160),
  summary TEXT NOT NULL DEFAULT '' CHECK (char_length(summary) <= 320),
  content_md TEXT NOT NULL DEFAULT '' CHECK (char_length(content_md) <= 30000),
  checklist_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  sync_to_ai BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  sort_order INTEGER NOT NULL DEFAULT 100,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS lado_knowledge_docs_active_idx
  ON public.lado_knowledge_docs (status, is_pinned DESC, folder ASC, sort_order ASC, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.lado_knowledge_workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,95}$'),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 140),
  category TEXT NOT NULL DEFAULT 'Operations' CHECK (char_length(category) BETWEEN 2 AND 50),
  summary TEXT NOT NULL DEFAULT '' CHECK (char_length(summary) <= 320),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  nodes_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS lado_knowledge_workflows_cat_idx
  ON public.lado_knowledge_workflows (category, enabled DESC, updated_at DESC);

ALTER TABLE public.lado_knowledge_docs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lado_knowledge_workflows ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lado_knowledge_docs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.lado_knowledge_workflows FROM PUBLIC, anon, authenticated;
