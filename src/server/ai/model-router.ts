import type { Agent, Company, DepartmentId } from "@/types/domain";

/**
 * Model router.
 * Two providers:
 *  - DeepSeek, called directly with DEEPSEEK_API_KEY. Model ids look like "deepseek:deepseek-flash".
 *  - OpenRouter, restricted to free models only (ids ending in ":free" or "openrouter/free").
 * A failing provider falls through to the other one, then to sandbox output, so a live demo never stalls.
 */

export interface OpenRouterCompletionResult {
  content: string;
  modelUsed: string;
  fallbackTriggered: boolean;
  tokensUsed: number;
  costUsd: number;
  durationMs: number;
  executionMode: "live_openrouter" | "sandbox_simulated";
}

export const DEEPSEEK_PREFIX = "deepseek:";
export const DEFAULT_DEEPSEEK_MODEL = "deepseek:deepseek-flash";
/** The paid reasoning model, used for the steps where judgement matters: planning, briefs, reviews, fact checks. */
export const DEEP_DEEPSEEK_MODEL = `deepseek:${process.env.DEEPSEEK_DEEP_MODEL?.trim() || "deepseek-v4-pro"}`;
export const FREE_ROUTER = "openrouter/free";
export const VISION_FREE_MODEL = "nvidia/nemotron-3.5-super-vl:free";

/** Free models that OpenRouter has retired, mapped to current free equivalents. */
const LEGACY_MODEL_MAP: Record<string, string> = {
  "meta-llama/llama-3.3-70b-instruct:free": "nvidia/nemotron-3-ultra-550b-a55b:free",
  "deepseek/deepseek-r1:free": "nvidia/nemotron-3-ultra-550b-a55b:free",
  "qwen/qwen-2.5-coder-32b-instruct:free": "nvidia/nemotron-3-ultra-550b-a55b:free",
  "google/gemma-3-27b-it:free": "nvidia/nemotron-3.5-super-vl:free",
  "mistralai/mistral-small-3.1-24b-instruct:free": "nvidia/nemotron-3.5-lightning:free",
  "nvidia/llama-3.1-nemotron-nano-8b-v1:free": "nvidia/nemotron-3.5-lightning:free",
  "deepseek/deepseek-chat": DEFAULT_DEEPSEEK_MODEL,
};

export function isDeepSeekModel(model: string): boolean {
  return model.startsWith(DEEPSEEK_PREFIX);
}

export function isFreeOpenRouterModel(model: string): boolean {
  return model === FREE_ROUTER || model.endsWith(":free");
}

/**
 * Maps legacy ids to current ones and makes sure no paid OpenRouter model is ever called.
 * Paid OpenRouter ids become the free router; DeepSeek ids pass through.
 */
export function normalizeModelId(model: string): string {
  const id = (model || "").replace(/ \(resilience-fallback\)$/, "").trim();
  if (!id) return FREE_ROUTER;
  if (LEGACY_MODEL_MAP[id]) return LEGACY_MODEL_MAP[id];
  if (isDeepSeekModel(id)) return id;
  if (isFreeOpenRouterModel(id)) return id;
  return FREE_ROUTER;
}

export function isOpenRouterConfigured(): boolean {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  return Boolean(key && key.length > 10);
}

export function isDeepSeekConfigured(): boolean {
  const key = process.env.DEEPSEEK_API_KEY?.trim();
  return Boolean(key && key.length > 10);
}

export function isLiveAIConfigured(): boolean {
  return isOpenRouterConfigured() || isDeepSeekConfigured();
}

/** Removes em and en dashes, which read as machine written. */
export function stripDashes(text: string): string {
  return text
    .replace(/(\d)\s*[\u2013\u2014]\s*(\d)/g, "$1 to $2")
    .replace(/\s+[\u2013\u2014]\s+/g, ", ")
    .replace(/[\u2013\u2014]/g, ", ");
}

const WRITING_RULES =
  "Writing rules: never use em dashes or en dashes, use commas, colons or full stops instead. No emoji. No hype words such as unlock, seamless, supercharge or game changer.";

/** Account lookups are cached briefly so every workspace refresh does not wait on them. */
const accountCache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = accountCache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.value as T;
  const value = await load();
  accountCache.set(key, { at: Date.now(), value });
  return value;
}

export function getOpenRouterKeyInfo() {
  return cached("openrouter", loadOpenRouterKeyInfo);
}

export function getDeepSeekBalance() {
  return cached("deepseek", loadDeepSeekBalance);
}

async function loadOpenRouterKeyInfo(): Promise<{
  label?: string;
  usage?: number;
  limit?: number | null;
  isFreeTier?: boolean;
} | null> {
  if (!isOpenRouterConfigured()) return null;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/key", {
      headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY!.trim()}` },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: { label?: string; usage?: number; limit?: number | null; is_free_tier?: boolean };
    };
    return {
      label: json.data?.label,
      usage: json.data?.usage ?? 0,
      limit: json.data?.limit ?? null,
      isFreeTier: json.data?.is_free_tier ?? true,
    };
  } catch {
    return null;
  }
}

async function loadDeepSeekBalance(): Promise<{ currency: string; total: number } | null> {
  if (!isDeepSeekConfigured()) return null;
  try {
    const res = await fetch("https://api.deepseek.com/user/balance", {
      headers: { Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY!.trim()}` },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      balance_infos?: Array<{ currency: string; total_balance: string }>;
    };
    const info = json.balance_infos?.find((b) => b.currency === "USD") ?? json.balance_infos?.[0];
    return info ? { currency: info.currency, total: Number(info.total_balance) } : null;
  } catch {
    return null;
  }
}

/** Published DeepSeek peak rates per 1M tokens (off peak is half). Used only when the API returns no cost. */
const DEEPSEEK_RATES: Record<string, { hit: number; miss: number; out: number }> = {
  "deepseek-flash": { hit: 0.006, miss: 0.3, out: 1.2 },
  "deepseek-v4-pro": { hit: 0.145, miss: 1.74, out: 3.48 },
};

interface Attempt {
  content: string;
  model: string;
  tokens: number;
  cost: number;
}

type ChatParams = { systemPrompt: string; userPrompt: string; temperature?: number; maxTokens?: number; images?: string[]; think?: boolean };

/** OpenAI style user message, with image parts when the request carries reference images. */
function userMessage(params: ChatParams) {
  if (!params.images?.length) return { role: "user", content: params.userPrompt };
  return {
    role: "user",
    content: [
      { type: "text", text: params.userPrompt },
      ...params.images.map((url) => ({ type: "image_url", image_url: { url } })),
    ],
  };
}

async function callDeepSeek(model: string, params: ChatParams): Promise<Attempt> {
  const apiModel = model.slice(DEEPSEEK_PREFIX.length);
  const isPro = apiModel.includes("pro");
  const response = await fetch(
    `${process.env.DEEPSEEK_BASE_URL?.trim() || "https://api.deepseek.com"}/chat/completions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY!.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: apiModel,
        // Thinking off keeps each department fast on stage; Pro keeps light reasoning.
        // Work that needs judgement (design) asks the model to reason at length before it answers.
        // Pro: light reasoning when the step needs thought (about 15 s), none otherwise (a few seconds).
        // Flash: full reasoning when the step needs thought; Flash is fast enough for it.
        ...(isPro
          ? params.think
            ? { reasoning_effort: "low" }
            : { thinking: { type: "disabled" } }
          : params.think
          ? { thinking: { type: "enabled" }, reasoning_effort: "high" }
          : { thinking: { type: "disabled" } }),
        temperature: params.temperature ?? 0.5,
        max_tokens: params.think ? (params.maxTokens ?? 1100) + 12000 : params.maxTokens ?? 1100,
        messages: [
          { role: "system", content: params.systemPrompt },
          userMessage(params),
        ],
      }),
      // Pro gets less time when thinking, so Flash can still answer within the request limit if Pro is slow.
      signal: AbortSignal.timeout(params.think && isPro ? 100000 : params.think ? 170000 : params.maxTokens && params.maxTokens > 3000 ? 150000 : 60000),
    }
  );
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`DeepSeek HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: {
      total_tokens?: number;
      completion_tokens?: number;
      prompt_cache_hit_tokens?: number;
      prompt_cache_miss_tokens?: number;
    };
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("DeepSeek returned an empty completion.");
  const u = data.usage ?? {};
  const rate = DEEPSEEK_RATES[apiModel] ?? DEEPSEEK_RATES["deepseek-flash"];
  const cost =
    ((u.prompt_cache_hit_tokens ?? 0) * rate.hit +
      (u.prompt_cache_miss_tokens ?? 0) * rate.miss +
      (u.completion_tokens ?? 0) * rate.out) /
    1_000_000;
  return {
    content,
    model,
    tokens: u.total_tokens ?? Math.round(content.length / 3.8),
    cost: Number(cost.toFixed(6)),
  };
}

async function callOpenRouterFree(models: string[], params: ChatParams): Promise<Attempt> {
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY!.trim()}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.OPENROUTER_SITE_URL || "http://localhost:3001",
      "X-Title": process.env.OPENROUTER_APP_NAME || "Nizaam.ai",
    },
    body: JSON.stringify({
      model: models[0],
      models: models.slice(0, 3),
      route: "fallback",
      // Hard guarantee: OpenRouter may only route to providers that charge nothing.
      provider: { max_price: { prompt: 0, completion: 0 } },
      // Free reasoning models can spend the whole budget thinking and return nothing; answer directly.
      reasoning: { enabled: false },
      temperature: params.temperature ?? 0.5,
      max_tokens: params.maxTokens ?? 1100,
      messages: [
        { role: "system", content: params.systemPrompt },
        userMessage(params),
      ],
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`OpenRouter HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }
  const data = (await response.json()) as {
    model?: string;
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { total_tokens?: number };
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("OpenRouter returned an empty completion.");
  return {
    content,
    model: data.model || models[0],
    tokens: data.usage?.total_tokens ?? Math.round(content.length / 3.8),
    cost: 0,
  };
}

/** Name kept for existing callers: routes to DeepSeek or free OpenRouter models. */
export async function callOpenRouter(params: {
  primaryModel: string;
  fallbackModels?: string[];
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  forceSandbox?: boolean;
  /** Reference images as data URLs. Sent only to vision models. */
  images?: string[];
  /** Let the model reason at length before answering. Slower, better for judgement work. */
  think?: boolean;
  /** Kept for callers; every text call now uses DeepSeek V4 Pro first, falling back to Flash, then free models. */
  deep?: boolean;
  sandboxGenerator: () => string;
}): Promise<OpenRouterCompletionResult> {
  const start = Date.now();
  const primary = normalizeModelId(params.primaryModel);
  const chain = Array.from(new Set([primary, ...(params.fallbackModels ?? []).map(normalizeModelId)]));

  const sandbox = (fallback: boolean): OpenRouterCompletionResult => {
    const content = stripDashes(params.sandboxGenerator());
    return {
      content,
      modelUsed: fallback ? `${primary} (resilience-fallback)` : primary,
      fallbackTriggered: fallback,
      tokensUsed: Math.max(180, Math.round(content.length / 3.8)),
      costUsd: 0,
      durationMs: Date.now() - start,
      executionMode: "sandbox_simulated",
    };
  };

  if (!isLiveAIConfigured() || params.forceSandbox) {
    // Short pause so the hand off between departments is visible on stage.
    await new Promise((resolve) => setTimeout(resolve, 650 + Math.floor(Math.random() * 450)));
    return sandbox(false);
  }

  const req = {
    systemPrompt: `${params.systemPrompt}\n\n${WRITING_RULES}`,
    userPrompt: params.userPrompt,
    temperature: params.temperature,
    maxTokens: params.maxTokens,
    images: params.images,
    think: params.think,
  };

  const deepseekModel = chain.find(isDeepSeekModel) ?? DEFAULT_DEEPSEEK_MODEL;
  let freeModels = chain.filter((m) => !isDeepSeekModel(m));
  // Images need a free vision model first in line.
  if (params.images?.length) freeModels = [VISION_FREE_MODEL, ...freeModels.filter((m) => m !== VISION_FREE_MODEL)];
  if (!freeModels.includes(FREE_ROUTER)) freeModels.push(FREE_ROUTER);

  const runDeepSeek = () => (isDeepSeekConfigured() ? callDeepSeek(deepseekModel, req) : null);
  const runDeep = () => (isDeepSeekConfigured() ? callDeepSeek(DEEP_DEEPSEEK_MODEL, req) : null);
  const runFree = () => (isOpenRouterConfigured() ? callOpenRouterFree(freeModels, req) : null);
  // Every text call runs on DeepSeek V4 Pro first, then Flash, then the free models.
  // Pro cannot read images, so a call that carries pictures stays on Flash.
  const order = !params.images?.length
    ? [runDeep, runDeepSeek, runFree]
    : isDeepSeekModel(primary)
    ? [runDeepSeek, runFree]
    : [runFree, runDeepSeek];

  for (const run of order) {
    const pending = run();
    if (!pending) continue;
    try {
      const r = await pending;
      return {
        content: stripDashes(r.content),
        modelUsed: r.model,
        fallbackTriggered: r.model !== primary,
        tokensUsed: r.tokens,
        costUsd: r.cost,
        durationMs: Date.now() - start,
        executionMode: "live_openrouter",
      };
    } catch (err) {
      console.warn("[Model router] provider failed, trying the next one:", err);
    }
  }
  return sandbox(true);
}

export function buildCompanyContextBlock(
  company: Company,
  memories: Array<{ title: string; category: string; content: string }>
): string {
  const memoryLines =
    memories.length > 0
      ? memories
          .slice(0, 6)
          .map((m) => `- [${m.category.toUpperCase()}] ${m.title}: ${m.content}`)
          .join("\n")
      : "- No additional memory documents uploaded yet.";

  return [
    `COMPANY: ${company.name} (${company.industry})`,
    `TAGLINE: ${company.tagline}`,
    `MISSION: ${company.mission}`,
    `TARGET AUDIENCE: ${company.targetAudience}`,
    `BRAND VOICE: ${company.brandVoice}`,
    `PRODUCTS / OFFERS: ${company.products.join(", ") || "Core flagship offer"}`,
    `PROHIBITED TERMS: ${company.prohibitedTerms || "None specified"}`,
    `BRAND COLORS: Primary ${company.brandColor}, Accent ${company.accentColor}`,
    `SAVED COMPANY NOTES (background only; use one only when it belongs to the owner's request, never as the subject):\n${memoryLines}`,
  ].join("\n");
}

export function generateSandboxDepartmentOutput(params: {
  company: Company;
  agent: Agent;
  objective: string;
  department: DepartmentId;
  priorSummary: string;
}): string {
  const { company, objective, department } = params;
  const mainProduct = company.products[0] || company.name;

  switch (department) {
    case "executive":
      return [
        `### Executive Delegation Plan, ${company.name}`,
        `**Objective:** ${objective}`,
        ``,
        `1. **Research Team:** Distill buyer pain points for *${company.targetAudience}* and define 3 differentiated positioning angles around **${mainProduct}**.`,
        `2. **Design Team:** Convert the primary positioning hook into a high-contrast visual card system anchored to \`${company.brandColor}\` and \`${company.accentColor}\`.`,
        `3. **Execution & Distribution:** Route all external deliverables through the **CEO Approval Inbox** before any connector publishes live.`,
        `4. **Guardrails:** Maintain brand voice (*${company.brandVoice}*) and strictly avoid prohibited words (${company.prohibitedTerms || "cliches"}).`,
      ].join("\n");

    case "research":
      return [
        `### Market & Positioning Brief, ${company.name}`,
        `**Target Segment:** ${company.targetAudience}`,
        ``,
        `#### Key Market Findings`,
        `- **Primary Friction:** Prospects in ${company.industry} are fatigued by generic claims and want proof of speed and measurable outcomes around *${objective}*.`,
        `- **Competitive Gap:** Incumbents force manual setup and fragmented tools. **${company.name}** wins by delivering clarity via **${mainProduct}**.`,
        ``,
        `#### Top 3 Campaign Hooks`,
        `1. *Direct Outcome Hook:* "How ${company.targetAudience.split(",")[0]} achieve faster results with ${mainProduct} without extra headcount."`,
        `2. *Contrarian Hook:* "Stop paying for bloated workflows in ${company.industry}. Here is the leaner playbook."`,
        `3. *Proof Hook:* "Behind the scenes of how ${company.name} executes '${objective.slice(0, 65)}' end-to-end."`,
      ].join("\n");

    case "design":
      return [
        `### Creative Direction & Visual Card System`,
        `- **Visual Theme:** High-contrast editorial card tailored to **${company.name}** (${company.industry}).`,
        `- **Color Palette:** Primary \`${company.brandColor}\` blended with Accent \`${company.accentColor}\` on dark obsidian surface.`,
        `- **Hero Headline:** \`${company.name}: ${mainProduct}\``,
        `- **Sub-headline:** \`Built for ${company.targetAudience.split(",")[0]}, zero fluff, real speed.\``,
        `- **Layout Specs:** 1080×1080 square for Instagram/Facebook + 1200×627 crisp telemetry card for LinkedIn.`,
        `- **Art Direction Note:** Emphasize clean geometric framing, clear visual hierarchy, and bold numeric callouts.`,
      ].join("\n");

    case "development":
      return [
        `### Engineering Spec & Implementation Blueprint`,
        `**Scope:** Technical foundation supporting *"${objective}"* for **${company.name}**.`,
        ``,
        `#### 1. Next.js API & Data Model (Neon Postgres)`,
        `- Add scoped table \`campaign_events (id, company_id, source_channel, payload_json, created_at)\` indexed on \`(company_id, created_at DESC)\`.`,
        `- Expose \`POST /api/webhooks/track\` with Zod validation and idempotency keys.`,
        ``,
        `#### 2. Rollout Checklist`,
        `- [ ] Ship database migration via \`drizzle-kit push\` on Neon preview branch.`,
        `- [ ] Wire real-time status streaming + automatic retry backoff on external webhooks.`,
        `- [ ] Add telemetry counters to track conversion lift from **${mainProduct}**.`,
      ].join("\n");

    case "hr":
      return [
        `### Lean Hiring Scorecard & Operational SOP`,
        `**Company:** ${company.name} | **Initiative:** ${objective}`,
        ``,
        `#### Role Mission & 30-60-90 Milestones`,
        `- **Day 30:** Own core workflows around **${mainProduct}** and establish baseline KPIs.`,
        `- **Day 60:** Automate recurring bottlenecks and collaborate directly with founder + AI agents.`,
        `- **Day 90:** Lead measurable growth/delivery impact across ${company.industry} accounts.`,
        ``,
        `#### Screening Rubric (1 to 5 Scale)`,
        `1. **Ownership & Velocity:** Ships end-to-end without heavy management.`,
        `2. **Domain Depth:** Understands ${company.targetAudience}.`,
        `3. **AI-Native Leverage:** Uses automation and clear systems to multiply output 5x.`,
      ].join("\n");

    case "social_media":
      return [
        `### Multi-Platform Campaign Pack, ${company.name}`,
        `Generated platform-native posts aligned to **${company.brandVoice}** and queued them in your **CEO Approval Inbox**:`,
        ``,
        `- **LinkedIn:** Authority-driven founder breakdown connecting *${objective}* directly to **${mainProduct}**.`,
        `- **Instagram:** Punchy visual caption paired with the Design Team's custom creative card.`,
        `- **Facebook:** Community-first update with clear call-to-action for your page followers.`,
        `- **WhatsApp Business:** Concise VIP broadcast (<55 words) built for high reply rates.`,
      ].join("\n");

    default:
      return [
        `### ${params.agent.roleTitle}: working draft`,
        `**Request:** ${objective}`,
        ``,
        `#### What I would do first`,
        `- Confirm the outcome you want for ${company.targetAudience.split(",")[0]} and the deadline.`,
        `- Draft the first version around **${mainProduct}** in the ${company.name} voice.`,
        `- Flag anything that needs your decision before it goes out.`,
        ``,
        `#### Next step`,
        `Review this draft in your inbox and ask me for changes in plain words.`,
      ].join("\n");
  }
}
