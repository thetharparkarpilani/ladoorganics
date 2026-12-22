-- 036: Lado autonomous-agent control plane. Safe by default: every agent starts disabled.
CREATE TABLE IF NOT EXISTS public.lado_agents (
 agent_key TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL,
 agent_type TEXT NOT NULL CHECK(agent_type IN ('central','worker')), domain TEXT NOT NULL,
 risk_level TEXT NOT NULL CHECK(risk_level IN ('low','medium','high','critical')),
 enabled BOOLEAN NOT NULL DEFAULT FALSE, runtime_ready BOOLEAN NOT NULL DEFAULT FALSE,
 allowed_actions JSONB NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(allowed_actions)='array'),
 last_heartbeat_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.lado_agent_tasks (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), assigned_agent_key TEXT NOT NULL REFERENCES public.lado_agents(agent_key),
 title TEXT NOT NULL CHECK(char_length(title) BETWEEN 3 AND 180),
 instruction TEXT NOT NULL CHECK(char_length(instruction) BETWEEN 5 AND 5000),
 status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','running','needs_approval','completed','failed','cancelled')),
 priority SMALLINT NOT NULL DEFAULT 5 CHECK(priority BETWEEN 1 AND 10), requires_approval BOOLEAN NOT NULL DEFAULT TRUE,
 requested_by TEXT NOT NULL, input JSONB NOT NULL DEFAULT '{}'::jsonb, result JSONB,
 attempts SMALLINT NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 20), last_error TEXT,
 scheduled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), started_at TIMESTAMPTZ, completed_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lado_agent_tasks_queue_idx ON public.lado_agent_tasks(status,priority DESC,scheduled_at,created_at);
CREATE INDEX IF NOT EXISTS lado_agent_tasks_agent_idx ON public.lado_agent_tasks(assigned_agent_key,created_at DESC);
CREATE TABLE IF NOT EXISTS public.lado_agent_approvals (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), task_id UUID NOT NULL REFERENCES public.lado_agent_tasks(id) ON DELETE CASCADE,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','expired')),
 requested_action TEXT NOT NULL, risk_level TEXT NOT NULL CHECK(risk_level IN ('low','medium','high','critical')),
 requested_by TEXT NOT NULL, reviewed_by TEXT, review_note TEXT,
 expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW()+INTERVAL '7 days'), reviewed_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lado_agent_approvals_pending_idx ON public.lado_agent_approvals(status,expires_at) WHERE status='pending';
CREATE TABLE IF NOT EXISTS public.lado_agent_activity (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, agent_key TEXT REFERENCES public.lado_agents(agent_key),
 task_id UUID REFERENCES public.lado_agent_tasks(id) ON DELETE SET NULL, event_type TEXT NOT NULL,
 summary TEXT NOT NULL CHECK(char_length(summary) BETWEEN 1 AND 1000),
 details JSONB NOT NULL DEFAULT '{}'::jsonb, actor TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lado_agent_activity_recent_idx ON public.lado_agent_activity(created_at DESC);
ALTER TABLE public.lado_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lado_agent_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lado_agent_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lado_agent_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lado_agents,public.lado_agent_tasks,public.lado_agent_approvals,public.lado_agent_activity FROM anon,authenticated;
REVOKE ALL ON SEQUENCE public.lado_agent_activity_id_seq FROM anon,authenticated;
INSERT INTO public.lado_agents(agent_key,name,description,agent_type,domain,risk_level,allowed_actions) VALUES
('central-manager','Lado Central AI','Coordinates tasks, delegates to specialists, checks outcomes and reports to the owner.','central','orchestration','critical','["read_agent_status","read_business_aggregates","draft_task_plan","suggest_specialist_subtasks"]'),
('order-manager','Order Manager','Reviews order events, validates order details and flags fulfilment exceptions.','worker','commerce','high','["read_order_summary","draft_order_review"]'),
('inventory-manager','Inventory Manager','Monitors product and variant stock and prepares replenishment recommendations.','worker','operations','high','["read_inventory_summary","draft_stock_recommendation"]'),
('customer-support','Customer Support','Drafts evidence-based answers from approved product, policy and order information.','worker','customer-care','medium','["read_published_knowledge","read_published_catalogue","draft_support_reply"]'),
('customer-follow-up','Customer Follow-up','Prepares consent-aware enquiry, post-delivery and repeat-purchase follow-ups.','worker','customer-care','high','["read_opt_in_aggregates","draft_follow_up"]'),
('marketing-manager','Marketing Manager','Plans campaigns and measures performance without publishing unapproved promotions.','worker','growth','high','["read_order_aggregates","read_product_demand","draft_campaign"]'),
('social-media-manager','Social Media Manager','Creates a content calendar and drafts brand-safe social posts for review.','worker','growth','high','["read_published_catalogue","read_published_content","draft_social_content"]'),
('seo-manager','SEO Manager','Reviews search visibility and proposes technical and content improvements.','worker','growth','medium','["read_public_catalogue","read_published_content_titles","draft_seo_recommendation"]'),
('sales-manager','Sales Manager','Organises retail, wholesale and corporate enquiries and prepares sales follow-ups.','worker','sales','high','["read_enquiry_aggregates","draft_sales_follow_up"]'),
('product-manager','Product Manager','Maintains product catalogue drafts and checks content against approved product facts.','worker','catalogue','high','["read_catalogue","draft_product_copy"]'),
('shipping-manager','Shipping Manager','Prepares dispatch workflows and monitors tracking exceptions when a carrier is connected.','worker','fulfilment','high','["read_fulfilment_aggregates","draft_dispatch_checklist"]'),
('returns-manager','Returns Manager','Classifies return requests and prepares policy-based resolutions for approval.','worker','customer-care','critical','["read_return_aggregates","draft_return_resolution"]'),
('supplier-manager','Supplier Manager','Monitors supplier records and prepares purchase requests for owner review.','worker','procurement','high','["read_supplier_directory","draft_purchase_request"]'),
('finance-analyst','Finance Analyst','Summarises reconciled sales, expenses and refunds; cannot move money or change bank details.','worker','finance','critical','["read_financial_aggregates","draft_financial_summary"]'),
('quality-compliance','Quality & Compliance','Checks batch documentation and compliance reminders against owner-approved records.','worker','quality','critical','["read_batch_records","draft_compliance_checklist"]'),
('website-operations','Website Operations','Monitors website health and prepares issue reports; production changes require owner approval.','worker','engineering','critical','["read_content_health","draft_issue_report"]')
ON CONFLICT(agent_key) DO NOTHING;
INSERT INTO public.lado_agent_activity(agent_key,event_type,summary,actor)
VALUES('central-manager','system.initialised','Agent registry installed. All agents remain disabled until runtime configuration and owner verification.','migration:036');
