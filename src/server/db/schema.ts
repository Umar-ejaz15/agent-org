import {
  pgTable,
  text,
  timestamp,
  integer,
  doublePrecision,
  boolean,
  jsonb,
} from "drizzle-orm/pg-core";
import type { DeliverableArtifact, VisualCardData } from "@/types/domain";

export const companies = pgTable("companies", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  tagline: text("tagline").notNull(),
  industry: text("industry").notNull(),
  brandColor: text("brand_color").notNull().default("#6366f1"),
  accentColor: text("accent_color").notNull().default("#06b6d4"),
  mission: text("mission").notNull(),
  targetAudience: text("target_audience").notNull(),
  brandVoice: text("brand_voice").notNull(),
  prohibitedTerms: text("prohibited_terms").notNull().default(""),
  websiteUrl: text("website_url").notNull().default(""),
  products: jsonb("products").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const agents = pgTable("agents", {
  id: text("id").primaryKey(),
  companyId: text("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  roleTitle: text("role_title").notNull(),
  department: text("department").notNull(),
  reportsToId: text("reports_to_id"),
  avatarInitials: text("avatar_initials").notNull().default("AI"),
  description: text("description").notNull(),
  systemPrompt: text("system_prompt").notNull(),
  primaryModel: text("primary_model").notNull(),
  fallbackModels: jsonb("fallback_models").$type<string[]>().notNull().default([]),
  temperature: doublePrecision("temperature").notNull().default(0.5),
  tools: jsonb("tools").$type<string[]>().notNull().default([]),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const brandMemories = pgTable("brand_memories", {
  id: text("id").primaryKey(),
  companyId: text("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  category: text("category").notNull(),
  content: text("content").notNull(),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  // Key of the original file in the Neon Object Storage "uploads" bucket, if one was attached.
  fileKey: text("file_key"),
  fileName: text("file_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const missions = pgTable("missions", {
  id: text("id").primaryKey(),
  companyId: text("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  objective: text("objective").notNull(),
  departments: jsonb("departments").$type<string[]>().notNull().default([]),
  directAgentId: text("direct_agent_id"),
  status: text("status").notNull().default("running"),
  executionMode: text("execution_mode").notNull().default("sandbox_simulated"),
  totalTokens: integer("total_tokens").notNull().default(0),
  totalCostUsd: doublePrecision("total_cost_usd").notNull().default(0),
  totalDurationMs: integer("total_duration_ms").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const missionSteps = pgTable("mission_steps", {
  id: text("id").primaryKey(),
  missionId: text("mission_id")
    .notNull()
    .references(() => missions.id, { onDelete: "cascade" }),
  agentId: text("agent_id").notNull(),
  agentName: text("agent_name").notNull(),
  department: text("department").notNull(),
  stepOrder: integer("step_order").notNull().default(0),
  status: text("status").notNull().default("queued"),
  modelUsed: text("model_used").notNull(),
  fallbackTriggered: boolean("fallback_triggered").notNull().default(false),
  promptSummary: text("prompt_summary").notNull(),
  outputMarkdown: text("output_markdown").notNull().default(""),
  artifactTitle: text("artifact_title").notNull().default(""),
  artifactType: text("artifact_type").notNull().default("executive_plan"),
  tokensUsed: integer("tokens_used").notNull().default(0),
  costUsd: doublePrecision("cost_usd").notNull().default(0),
  durationMs: integer("duration_ms").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const approvals = pgTable("approvals", {
  id: text("id").primaryKey(),
  companyId: text("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  missionId: text("mission_id"),
  agentName: text("agent_name").notNull(),
  department: text("department").notNull(),
  platform: text("platform").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  hashtags: jsonb("hashtags").$type<string[]>().notNull().default([]),
  visualPrompt: text("visual_prompt"),
  visualCardData: jsonb("visual_card_data").$type<VisualCardData | null>(),
  artifact: jsonb("artifact").$type<DeliverableArtifact | null>(),
  status: text("status").notNull().default("pending"),
  revisionNotes: text("revision_notes"),
  publishedUrl: text("published_url"),
  publishResponse: text("publish_response"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const connectors = pgTable("connectors", {
  id: text("id").primaryKey(),
  companyId: text("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  platform: text("platform").notNull(),
  displayName: text("display_name").notNull(),
  accountHandle: text("account_handle").notNull().default(""),
  status: text("status").notNull().default("sandbox_ready"),
  mode: text("mode").notNull().default("sandbox"),
  config: jsonb("config").$type<Record<string, string>>().notNull().default({}),
  lastTestedAt: timestamp("last_tested_at", { withTimezone: true }),
  lastError: text("last_error"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const publishLogs = pgTable("publish_logs", {
  id: text("id").primaryKey(),
  companyId: text("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  approvalId: text("approval_id").notNull(),
  platform: text("platform").notNull(),
  mode: text("mode").notNull().default("sandbox"),
  status: text("status").notNull().default("success"),
  externalId: text("external_id"),
  externalUrl: text("external_url"),
  message: text("message").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
