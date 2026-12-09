-- Websites, designs and hiring plans keep their structured output on the approval.
ALTER TABLE "approvals" ADD COLUMN IF NOT EXISTS "artifact" jsonb;
-- Set when the owner asks one person directly.
ALTER TABLE "missions" ADD COLUMN IF NOT EXISTS "direct_agent_id" text;
-- A signed post can wait for a chosen time.
ALTER TABLE "approvals" ADD COLUMN IF NOT EXISTS "scheduled_for" timestamptz;
